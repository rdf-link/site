/* The types of a site, those of every site included. They say what its files can have, what that is in
   RDF, and what templates get for it: the object of a thing, and the members of a collection. */
import { File } from '../object/file/mod.ts'
import { Author, Collection, CollectionPage, FeedPage, Page, PageSeries, RobotsPage } from '../object/page/mod.ts'
import { Reference } from '../object/resource/mod.ts'
import { LiteralAs, LiteralFrom, SetFrom, type TermWrapper } from '@rdfjs/wrapper'
import { SiteError } from '../utils/error.ts'
import { textIn } from '../utils/language.ts'
import { byTitle, inOrder, type IOrder } from '../utils/order.ts'
import { as } from '../utils/thing.ts'
import type { Property, ToObject } from './property.ts'
import { Type, parentsOf, type ITypeSource } from './type.ts'

/* The class of the objects of a type: what a page has, and each property that the type declares */
export type ObjectClass = new (...values: ConstructorParameters<typeof Page>) => Page & Record<string, unknown>

/* The default export of the file that a type has as its object: from the class of its objects, one with more,
   such as what can be worked out from their properties */
export type IObjectExtension = (Declared: ObjectClass) => ObjectClass

/* Something of the site's own data, which isn't a page, but has a title and a description like one. Its
   url is that of its model, if that has one */
export class Entry extends Page {}

/* By the name of the type. One that isn't here has that of the type that it is a subclass of */
const OBJECTS: Record<string, new (...values: any[]) => TermWrapper> = { Author, Collection, CollectionPage, FeedPage, File, Page, PageSeries, Reference, RobotsPage }

/* All that something of several types can have, by name */
export const propertiesOf = (names: string[], types: Types): Map<string, Property> => new Map(names.flatMap((name) => [...types.get(name)?.properties ?? []]))

export class Types {
  readonly sources: ITypeSource[]
  /* By name */
  readonly #types = new Map<string, Type>()
  readonly #classes = new Map<string, new (...values: any[]) => TermWrapper>()

  /* Checked before: see check.ts */
  constructor(sources: ITypeSource[]) {
    this.sources = sources
    const byName = new Map(sources.map((source) => [source.name, source]))
    const add = (name: string): Type => {
      const source = byName.get(name)!
      const type = this.#types.get(name) ?? new Type(source, parentsOf(source.model).map(add))
      this.#types.set(name, type)
      return type
    }
    for (const name of byName.keys()) add(name)
    for (const type of this.all) this.#classes.set(type.name, this.#classOf(type))
  }

  /* Each after those that it is a subclass of */
  get all(): Type[] {
    return [...this.#types.values()]
  }

  get(name: string): Type | undefined {
    return this.#types.get(name)
  }

  /* The type of a thing: the closest, as a page of a type is also a page, and of a file that is a page too, the
     page */
  of(thing: TermWrapper): Type | undefined {
    const { types } = as(Page, thing)
    const found = this.all.filter((type) => types.has(type.class))
    const closest = found.filter((type) => !found.some((other) => other !== type && other.is(type.name)))
    return closest.find((type) => type.is('Page')) ?? closest[0]
  }

  nameOf(thing: TermWrapper): string {
    return this.of(thing)?.name ?? 'Page'
  }

  /* A thing as an object of its type. Without one here, such as a page elsewhere, it is of the first class
     given, by the name of its type */
  object<Kind extends TermWrapper = Page>(thing: TermWrapper, [otherwise = '']: string[] = []): Kind {
    return as(this.#classes.get(this.of(thing)?.name ?? otherwise) ?? Entry, thing) as Kind
  }

  /* What the members of a collection are. Those of a series are pages */
  memberTypeOf({ memberTypes }: Collection): Type | undefined {
    const [address] = memberTypes
    return address === undefined ? this.get('Page') : this.all.find((type) => type.class === address)
  }

  /* The members of a collection, each an object of its type, in the order that lists have them: that of the
     properties that it is ordered by, or else as they are written. A series has an order of its own */
  members<Kind extends TermWrapper = Page>(collection: Collection): Kind[] {
    if (collection instanceof PageSeries) return [...collection.pages ?? []].map((page) => this.object<Kind>(page))
    return this.inOrder([...collection.members].map((member) => this.object<Kind>(member)), this.memberTypeOf(collection), collection.orderBy)
  }

  /* By the first property, given by its address, then by the next for those with the same value, and in the end by title */
  inOrder<Kind extends TermWrapper>(members: Kind[], type: Type | undefined, orderBy: IOrder[] = []): Kind[] {
    const orders = orderBy.flatMap(({ isDescending, orderProperty }) => {
      const property = [...type?.properties.values() ?? []].find((one) => one.path === orderProperty)
      return property ? [{ isDescending, property }] : []
    })
    if (orders.length === 0) return members
    /* Texts in several languages are compared in that of what they are of */
    const valueOf = (member: Kind, property: Property) => (property.datatype === 'LangString'
      ? textIn(SetFrom.subjectPredicate(member, property.path, LiteralAs.langTuple, LiteralFrom.langTuple), as(Page, member).languageTag)
      : property.of(member, this.toObject)[0])
    const isTitled = type!.is('Describable')
    return members.sort((a, b) => orders.reduce((found, { isDescending, property }) => found || inOrder(valueOf(a, property), valueOf(b, property), isDescending), 0)
      || (isTitled ? byTitle(a as unknown as Page, b as unknown as Page) : 0))
  }

  readonly toObject: ToObject = (thing, classes) => this.object(thing, classes)

  /* That of the closest type that has one, with the properties of the site's own */
  #classOf(type: Type): new (...values: any[]) => TermWrapper {
    const found = type.lineage.map(({ name }) => OBJECTS[name]).find(Boolean) ?? Entry
    if (type.own.length === 0 && !type.object) return found
    const Declared = class extends (found as unknown as typeof Page) {} as unknown as ObjectClass
    for (const property of type.own) Object.defineProperty(Declared.prototype, property.name, property.accessor(this.toObject))
    if (!type.object) return Declared
    const Extended = (type.object as IObjectExtension)(Declared)
    if (typeof Extended !== 'function' || !(Extended === Declared || Extended.prototype instanceof Declared)) throw new SiteError(`The object of the type ${type.name} must be a class that extends the one it is given`)
    return Extended
  }
}
