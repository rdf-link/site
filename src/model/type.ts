/* A type of thing, as site.yml links to it and its model declares it. */
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { fileName } from '../utils/words.ts'
import { Property, type Declaration } from './property.ts'

/* What site.yml says of a type, with what the files that it links to have */
export interface ITypeSource {
  name: string
  /* The file that declares it, for errors */
  file: string
  model: Declaration
  template: string | undefined
  list: string | undefined
  /* What the file of its objects exports */
  object: unknown
  /* Where that file is */
  objectFile?: string | undefined
  hasSource: boolean
  /* Whether it is the site's own, rather than one of the base of every site */
  isOwn: boolean
}

export class Type {
  /* As site.yml has it, such as MusicEvent */
  readonly name: string
  readonly file: string
  readonly class: string
  /* All that it has the properties of */
  readonly parents: Type[]
  /* Those of them that it is a kind of, which RDF says of its class */
  readonly superclasses: Type[]
  readonly isOwn: boolean
  /* Those that it declares itself, in order: new ones, and those of a type that it is a subclass of,
     which it says more of, such as that one is needed */
  readonly added: Property[]
  readonly refined: Property[]
  readonly template: string | undefined
  /* What shows several, on the page of a collection */
  readonly list: string | undefined
  readonly object: unknown
  readonly hasSource: boolean
  /* What the names of its things follow in their addresses, or URNs. By default, #event- for Event, if
     the site has any */
  readonly uriSpace: string | undefined
  /* What the addresses of its pages end with, for those that are a file of another format than HTML */
  readonly extension: string | undefined
  /* The property that others can name its things by too */
  readonly namedBy: string | undefined
  /* What several are called. Left out when the title of their collection says it */
  readonly plural: string | undefined
  /* The property that lists have its things in the order of: that of their files, without one */
  readonly orderBy: string | undefined
  /* Whether only this package needs its things, so that no Turtle has them */
  readonly isInternal: boolean

  constructor({ file, hasSource, isOwn, list: listed, model, name, object, template }: ITypeSource, parents: Type[]) {
    this.name = name
    this.file = file
    this.class = String(model.class)
    this.parents = parents
    this.superclasses = parents.filter((parent) => superclassesOf(model).includes(parent.name))
    this.isOwn = isOwn
    this.object = object
    this.list = listed ?? inherited(parents, 'list')
    this.template = template ?? inherited(parents, 'template')
    this.hasSource = hasSource || parents.some((parent) => parent.hasSource)
    this.uriSpace = (model.uriSpace as string | undefined) ?? inherited(parents, 'uriSpace') ?? (hasSource ? `#${fileName(name)}-` : undefined)
    this.extension = model.extension as string | undefined
    this.namedBy = model.namedBy as string | undefined
    this.plural = model.plural as string | undefined
    this.orderBy = (model.orderBy as string | undefined) ?? inherited(parents, 'orderBy')
    this.isInternal = model.internal === true
    const declared = Object.entries(entriesOf(model.property)).map(([key, item]): [string, Declaration] => [key, entriesOf(item)])
    this.added = declared.filter(([key]) => !this.#inherited(key)).map(([key, item]) => new Property(key, { path: namespaceOf(this.class) + key, ...item }))
    this.refined = declared.flatMap(([key, item]) => {
      const property = this.#inherited(key)
      return property ? [new Property(key, { path: property.path, class: property.classes, datatype: property.datatype, label: property.label, ordered: property.isOrdered, ...item })] : []
    })
  }

  /* Everything that a thing of the type can have, by name */
  get properties(): Map<string, Property> {
    return new Map([...this.parents.flatMap((parent) => [...parent.properties.values()]), ...this.refined, ...this.added].map((property) => [property.name, property]))
  }

  /* What it, and those of the site's own that it is a subclass of, add to the types of every site */
  get own(): Property[] {
    return this.isOwn ? [...this.parents.flatMap((parent) => parent.own), ...this.added] : []
  }

  /* Whether it is a type, or has all that it has, by name */
  is(name: string): boolean {
    return this.name === name || this.parents.some((parent) => parent.is(name))
  }

  /* Itself, then those that it is a subclass of, the closest first */
  get lineage(): Type[] {
    return [...new Set([this, ...this.parents, ...this.parents.flatMap((parent) => parent.lineage)])]
  }

  #inherited(key: string): Property | undefined {
    return this.parents.map((parent) => parent.properties.get(key)).find(Boolean)
  }
}

const inherited = <Key extends 'list' | 'orderBy' | 'template' | 'uriSpace'>(parents: Type[], key: Key): Type[Key] | undefined => parents.map((parent) => parent[key]).find((value) => value !== undefined)

/* What the address of a class starts with, such as https://schema.org/ */
const namespaceOf = (address: string) => address.replace(/[^/#]*$/, '')

/* The names of the types that a model says it is a kind of */
export const superclassesOf = (model: Declaration): string[] => list(model.subClassOf).map(String)

/* Those, and the ones whose properties it only includes */
export const parentsOf = (model: Declaration): string[] => [...new Set([...superclassesOf(model), ...list(model.include).map(String)])]
