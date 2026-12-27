/* The types that a site declares itself, in its type folder. A declaration has the terms of
   SHACL as its keys, and gives the type a shape, and its objects a class. */
import { File } from '@rdf-link/object/file'
import { CollectionPage, Page as PageObject, PageDate } from '@rdf-link/object/page'
import { PAGE, RDFS, SHACL, XSD } from '@rdf-link/vocabulary'
import { LiteralAs, LiteralFrom, NamedNodeAs, NamedNodeFrom, OptionalAs, OptionalFrom, SetFrom, TermAs, TermFrom, TermWrapper } from '@rdfjs/wrapper'
import { SiteError } from '../utils/error.ts'
import { plainText, renderMarkdown } from '../utils/markdown.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { inWords, typeName } from '../utils/words.ts'
import { oneOf, rule, show, type Check } from './rule.ts'
import { Entry } from './data.ts'
import { Page } from './page.ts'
import { optional, Property, required } from './property.ts'
import { Shape, type Properties } from './shape.ts'
import { Bool, Count, Day, FileAt, FullAddress, LinkAddress, PageAt, Text, Value } from './value.ts'

type As = Parameters<typeof SetFrom.subjectPredicate<unknown>>[2]
type From = Parameters<typeof SetFrom.subjectPredicate<any>>[3]

/* A kind of value that a type can declare, which its objects read and write as RDF */
class DeclaredValue extends Value<any> {
  readonly as: As
  readonly from: From
  /* Those of its literals. It has none when it refers to something */
  readonly datatypes: string[]
  /* As structured data has it, from what the object has */
  readonly json: (value: any) => unknown

  constructor({ check, write }: Value<any>, as: As, from: From, datatypes: string[], json: (value: any) => unknown = (value) => value) {
    super(check, write)
    this.as = as
    this.from = from
    this.datatypes = datatypes
    this.json = json
  }
}

const addressOf = ({ value }: { value: string }) => value

/* By datatype, or by class */
const KINDS = {
  Boolean: new DeclaredValue(Bool, LiteralAs.boolean, LiteralFrom.boolean, [XSD.boolean]),
  Date: new DeclaredValue(Day, PageDate.as, PageDate.from, [XSD.date, XSD.dateTime], ({ text }: PageDate) => text),
  File: new DeclaredValue(FileAt, TermAs.instance(File), TermFrom.instance, [], addressOf),
  Integer: new DeclaredValue(new Value(rule('a whole number', Number.isInteger)), LiteralAs.number, LiteralFrom.integer, [XSD.integer]),
  /* With no datatype of its own */
  Markdown: new DeclaredValue(Text, LiteralAs.string, LiteralFrom.string, [XSD.string], (text: string) => plainText(renderMarkdown(text))),
  Number: new DeclaredValue(new Value(rule('a number', Number.isFinite)), LiteralAs.number, LiteralFrom.double, [XSD.double]),
  Page: new DeclaredValue(PageAt, TermAs.instance(PageObject), TermFrom.instance, [], addressOf),
  Text: new DeclaredValue(Text, LiteralAs.string, LiteralFrom.string, [XSD.string]),
  Url: new DeclaredValue(new Value<string>(LinkAddress.check, (url, writer) => [writer.address(url)]), NamedNodeAs.string, NamedNodeFrom.string, []),
}

export type Kind = keyof typeof KINDS

const { Page: _page, ...DATATYPES } = KINDS

/* With either a datatype or a class, and counts that values can meet */
const isWhole: Check = (name, value) => {
  const { class: referred, datatype, maxCount, minCount } = entriesOf(value)
  return [
    ...(typeof minCount === 'number' && typeof maxCount === 'number' && maxCount > 0 && minCount > maxCount ? [`${name}: minCount, ${minCount}, is more than maxCount, ${maxCount}`] : []),
    ...(datatype && referred ? [`${name}: has both a datatype and a class, and can only have one`] : []),
    ...(datatype || referred ? [] : [`${name}: datatype is missing, or class`]),
  ]
}

/* The keys of a property. Those of these two shapes that aren't named after their term in SHACL
   are class, for sh:targetClass, subClassOf, for rdfs:subClassOf, and label, for sh:name */
export const PropertyDeclaration = new Shape(TermWrapper, SHACL.PropertyShape, {
  path: required(SHACL.path, FullAddress, null),
  datatype: optional(SHACL.datatype, new Value<Exclude<Kind, 'Page'>>(oneOf(...Object.keys(DATATYPES))), null),
  class: optional(SHACL.class, new Value<'Page'>(oneOf('Page')), null),
  minCount: optional(SHACL.minCount, new Value<number>(rule('a whole number, from 0', (value) => Number.isInteger(value) && Number(value) >= 0)), null),
  maxCount: optional(SHACL.maxCount, Count, null),
  label: optional(SHACL.name, Text, null),
}, isWhole)

/* Without those that every page, or every entry, has already */
const isOwn: Check = (_, value, known) => {
  const { property, subClassOf } = entriesOf(value)
  if (property === undefined || property === null) return []
  if (!isObject(property)) return [`property must have properties, not be ${show(property)}`]
  const isPage = subClassOf === 'Page'
  /* A page's content is its Markdown */
  const taken = isPage ? [...Object.keys(Page.property), 'content'] : Object.keys(Entry.property)
  return Object.entries(property).flatMap(([key, item]) => {
    const { path } = entriesOf(item)
    if (taken.includes(key)) return [`property: ${key} is a property that every ${isPage ? 'page' : 'type'} has already`]
    if (!/^[a-z][A-Za-z0-9]*$/.test(key)) return [`property: ${key} must be a name of letters and digits, starting with a lowercase letter`]
    if (isPage && Object.values<unknown>(PAGE).includes(path)) return [`property: ${key}: path is ${path}, which every page has already`]
    return PropertyDeclaration.check(`property: ${key}`, item, known)
  })
}

type IPropertyDeclaration = typeof PropertyDeclaration.written

/* The keys of a type */
export const TypeDeclaration = new Shape(TermWrapper, SHACL.NodeShape, {
  class: required(SHACL.targetClass, FullAddress, null),
  /* Of the class, rather than of the shape */
  subClassOf: optional(RDFS.subClassOf, new Value<'Page'>(oneOf('Page')), null),
  /* By name, in the order they show */
  property: optional(SHACL.property, new Value<Record<string, IPropertyDeclaration>>(() => []), null),
}, isOwn)

/* A property that a type declares */
export class OwnProperty extends Property<any, 'optional' | 'many'> {
  readonly kind: Kind
  /* What it is called, such as start date */
  readonly label: string
  /* Undefined for a declaration with a mistake, for which any value is fine */
  readonly declared: DeclaredValue

  constructor(name: string, { class: referred, datatype, label, maxCount, minCount, path }: Partial<IPropertyDeclaration>) {
    const kind = referred ?? datatype ?? 'Text'
    const value = Object.hasOwn(KINDS, kind) && (referred || datatype) ? KINDS[kind] : new Value<any>(() => [])
    super(String(path), value, maxCount === 1 ? 'optional' : 'many', undefined, { min: Number(minCount) || 0, max: Number(maxCount) || Infinity })
    this.kind = kind
    this.label = label ?? inWords(name)
    this.declared = value as DeclaredValue
  }

  /* The values that an object of the type has, one or several */
  of(object: object, name: string): unknown[] {
    const value = (object as Record<string, unknown>)[name]
    if (this.max !== 1) return [...value as Set<unknown>]
    return value === undefined ? [] : [value]
  }

  /* How an object has it: a value, or undefined, when there is one at most, and a set otherwise */
  get accessor(): PropertyDescriptor {
    const { max, path, declared: { as, from } } = this
    if (max !== 1) return { get(this: TermWrapper) { return SetFrom.subjectPredicate(this, path, as, from) } }
    return {
      get(this: TermWrapper) { return OptionalFrom.subjectPredicate(this, path, as) },
      set(this: TermWrapper, value: unknown) { OptionalAs.object(this, path, value, from) },
    }
  }
}

/* The class of the objects of a type: what a page has, and each property that the type declares */
export type ObjectClass = new (...values: ConstructorParameters<typeof PageObject>) => PageObject & Record<string, unknown>

/* The default export of a file of a site's object folder: from the class of a type, one with
   more, such as what can be worked out from its properties */
export type IObjectExtension = (Declared: ObjectClass) => ObjectClass

export class OwnType {
  /* Such as MusicEvent */
  readonly name: string
  /* That of its declaration, and its template, such as music-event */
  readonly file: string
  readonly class: string
  readonly isPage: boolean
  /* Those that it declares, by name, in order */
  readonly own: Record<string, OwnProperty>
  /* With what every page, or every entry, has */
  readonly shape: Shape<any, any>

  constructor(file: string, declaration: unknown, extend?: IObjectExtension) {
    const { class: address, property, subClassOf } = entriesOf(declaration)
    this.file = file
    this.name = typeName(file)
    this.class = String(address)
    this.isPage = subClassOf === 'Page'
    this.own = Object.fromEntries(Object.entries(entriesOf(property)).map(([key, item]) => [key, new OwnProperty(key, entriesOf(item))]))
    const base: Shape<any, any> = this.isPage ? Page : Entry
    this.shape = base.of(this.#object(extend), this.class).with(this.own as Properties)
  }

  #object(extend: IObjectExtension | undefined): ObjectClass {
    const Declared = class extends (this.isPage ? CollectionPage : PageObject) {}
    for (const [key, property] of Object.entries(this.own)) Object.defineProperty(Declared.prototype, key, property.accessor)
    if (!extend) return Declared as unknown as ObjectClass
    const Extended = extend(Declared as unknown as ObjectClass)
    if (typeof Extended !== 'function' || !(Extended === Declared as unknown || Extended.prototype instanceof Declared)) throw new SiteError(`The object of the type ${this.name} must be a class that extends the one it is given`)
    return Extended
  }
}
