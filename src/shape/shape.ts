/* What a thing of a type can have, as a site's files have it, with the class of its objects.
   What its RDF can be is for the shapes of @rdf-link/shapes to say. */
import type { OneOrMore } from '../utils/list.ts'
import { isObject } from '../utils/object.ts'
import { show, suggestion, type Check, type IKnown } from './rule.ts'
import type { Cardinality, Property } from './property.ts'
import type { IWriter, ObjectOf } from './value.ts'

type AnyProperty = Property<any, Cardinality, any>
export type Properties = Record<string, AnyProperty>

/* Each is a property that the object has too, or null */
type On<Thing, P> = { [Name in keyof P]: P[Name] extends Property<any, any, infer Key>
  ? ([Key] extends [null] ? unknown : [Key] extends [undefined] ? (Name extends keyof Thing ? unknown : never) : [Key] extends [keyof Thing] ? unknown : never)
  : never }

type How<P, Name extends keyof P> = P[Name] extends Property<any, infer H, any> ? H : never
type Names<P, H extends Cardinality> = { [Name in keyof P]: How<P, Name> extends H ? Name : never }[keyof P]
type ValueOf<P, Name extends keyof P> = P[Name] extends Property<infer Written, infer H, any> ? (H extends 'many' | 'ordered' ? OneOrMore<Written> : Written) : never

/* What a file can have: one that isn't required can be left out, or empty */
export type Written<P> =
  & { [Name in Names<P, 'required'>]: ValueOf<P, Name> }
  & { [Name in Names<P, 'optional' | 'many' | 'ordered'>]?: ValueOf<P, Name> | null | undefined }

type Optional<P> = { [Name in keyof P]: P[Name] extends Property<infer Value, infer H, infer Key> ? Property<Value, H extends 'required' ? 'optional' : H, Key> : never }

export class Shape<Thing, P extends Properties> {
  /* Only for TypeScript */
  declare readonly written: Written<P>
  readonly Object: ObjectOf<Thing>
  readonly class: string
  readonly property: P
  /* What its properties have to be together */
  readonly #also: Check[]

  constructor(Object: ObjectOf<Thing>, target: string, property: P & On<Thing, P>, ...also: Check[]) {
    this.Object = Object
    this.class = target
    this.property = property
    this.#also = also
  }

  /* The same type, with other properties, or without some */
  with<More extends Properties>(property: More & On<Thing, More>, ...also: Check[]): Shape<Thing, Omit<P, keyof More> & More> {
    return new Shape<Thing, any>(this.Object, this.class, { ...this.property, ...property }, ...this.#also, ...also)
  }

  without<Name extends keyof P & string>(...names: Name[]): Shape<Thing, Omit<P, Name>> {
    return this.#of(Object.fromEntries(Object.entries(this.property).filter(([name]) => !(names as string[]).includes(name))))
  }

  /* With nothing required, for what can come from somewhere else, such as defaults */
  partial(): Shape<Thing, Optional<P>> {
    return this.#of(Object.fromEntries(Object.entries(this.property).map(([name, property]) => [name, property.optional()])))
  }

  /* The same properties, for another class of objects, which has to have them too */
  of<Other>(Object: ObjectOf<Other> & (P extends On<Other, P> ? unknown : never), target: string): Shape<Other, P> {
    return new Shape<Other, any>(Object, target, this.property, ...this.#also)
  }

  #of(property: Properties): any {
    return new Shape<Thing, any>(this.Object, this.class, property, ...this.#also)
  }

  /* The problems with what is written, those of properties that are missing first */
  check(name: string, value: unknown, known: IKnown): string[] {
    const prefix = name && `${name}: `
    if (!isObject(value)) return [`${prefix}must have properties, not be ${show(value)}`]
    const isMissing = (item: unknown) => item === undefined || item === null || item === ''
    return [
      ...Object.keys(this.property).filter((key) => this.property[key]!.min >= 1 && isMissing(value[key])).map((key) => `${prefix}${key} is missing`),
      ...Object.entries(value).flatMap(([key, item]) => {
        const property = Object.hasOwn(this.property, key) ? this.property[key] : undefined
        if (!property) return [`${prefix}${key} is not a property it can have${suggestion(key, Object.keys(this.property))}`]
        return item === null ? [] : property.check(`${prefix}${key}`, item, known)
      }),
      ...this.#also.flatMap((check) => check(name, value, known)),
    ]
  }

  /* Sets what is written on an object of the type */
  write(object: Thing, values: object, writer: IWriter): void {
    for (const [name, property] of Object.entries(this.property)) property.write(object as object, name, (values as Record<string, any>)[name], writer)
  }
}
