/* A type of thing, as site.yml links to it and its model declares it. */
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { Property, type Declaration } from './property.ts'

/* What site.yml says of a type, with what the files that it links to have */
export interface ITypeSource {
  name: string
  /* The file that declares it, for errors */
  file: string
  model: Declaration
  template: string | undefined
  list: string | undefined
  /* The addresses of those that only what shows things of the type needs */
  stylesheet?: string[] | undefined
  script?: string[] | undefined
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
  /* Those that it is a subclass of, and has the properties of */
  readonly parents: Type[]
  readonly isOwn: boolean
  /* Those that it declares itself, in order: new ones, and those of a type that it is a subclass of,
     which it says more of, such as that one is needed */
  readonly added: Property[]
  readonly refined: Property[]
  readonly template: string | undefined
  /* What shows several, on the page of a collection */
  readonly list: string | undefined
  readonly stylesheets: string[]
  readonly scripts: string[]
  readonly object: unknown
  readonly hasSource: boolean
  /* What the addresses of its pages end with, for those that are a file of another format than HTML */
  readonly extension: string | undefined
  /* The property that others can name its things by too */
  readonly namedBy: string | undefined
  /* Whether only this package needs its things, so that no Turtle has them */
  readonly isInternal: boolean

  constructor({ file, hasSource, isOwn, list: listed, model, name, object, script, stylesheet, template }: ITypeSource, parents: Type[]) {
    this.name = name
    this.file = file
    this.class = String(model.class)
    this.parents = parents
    this.isOwn = isOwn
    this.object = object
    this.list = listed ?? inherited(parents, 'list')
    this.template = template ?? inherited(parents, 'template')
    /* By default, like its template, those of a type that it is a subclass of */
    this.stylesheets = stylesheet ?? parents.find(({ stylesheets }) => stylesheets.length > 0)?.stylesheets ?? []
    this.scripts = script ?? parents.find(({ scripts }) => scripts.length > 0)?.scripts ?? []
    this.hasSource = hasSource || parents.some((parent) => parent.hasSource)
    this.extension = model.extension as string | undefined
    this.namedBy = model.namedBy as string | undefined
    this.isInternal = model.internal === true
    const declared = Object.entries(entriesOf(model.property)).map(([key, item]): [string, Declaration] => [key, entriesOf(item)])
    this.added = declared.filter(([key]) => !this.#inherited(key)).map(([key, item]) => new Property(key, { path: this.vocabulary + key, ...item }))
    this.refined = declared.flatMap(([key, item]) => {
      const property = this.#inherited(key)
      return property ? [new Property(key, { path: property.path, class: property.classes, datatype: property.datatype, label: property.label, ...item })] : []
    })
  }

  /* What the address of its class starts with, such as https://schema.org/ */
  get vocabulary(): string {
    return this.class.replace(/[^/#]*$/, '')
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

const inherited = <Key extends 'list' | 'template'>(parents: Type[], key: Key): Type[Key] | undefined => parents.map((parent) => parent[key]).find((value) => value !== undefined)

/* The names of the types that a model is a subclass of */
export const parentsOf = (model: Declaration): string[] => list(model.subClassOf).map(String)
