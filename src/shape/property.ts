/* A property of a type, as a site's files have it: its term, the kind of its values, and how
   many it can have. It checks what is written, and writes it to an object. */
import type { IWriter, Value } from './value.ts'
import type { IKnown } from './rule.ts'
import { list, type OneOrMore } from '../utils/list.ts'

export type Cardinality = 'required' | 'optional' | 'many' | 'ordered' | 'derived'

interface ICounts {
  min?: number | undefined
  max?: number | undefined
}

/* What it is called on the object, when that isn't its name in the files. Null for one that
   the object doesn't have, or that is written in another way */
type On = string | null | undefined

export class Property<Written, How extends Cardinality, Name extends On = undefined> {
  readonly path: string
  readonly value: Value<Written>
  readonly how: How
  readonly on: Name
  readonly min: number
  readonly max: number

  constructor(path: string, value: Value<Written>, how: How, on?: Name, { min = how === 'required' ? 1 : 0, max = how === 'required' || how === 'optional' ? 1 : Infinity }: ICounts = {}) {
    this.path = path
    this.value = value
    this.how = how
    this.on = on as Name
    this.min = min
    this.max = max
  }

  /* The same, that needn't be there */
  optional(): Property<Written, Cardinality, Name> {
    return this.how === 'required' ? new Property(this.path, this.value, 'optional', this.on) : this
  }

  check(name: string, value: unknown, known: IKnown): string[] {
    if (this.how === 'derived') return [`${name} can't be written, as it is worked out from the site's pages`]
    if (this.max === 1) return this.value.check(name, value, known)
    const values = Array.isArray(value) ? value : [value]
    if (values.length < this.min) return [`${name} must have at least ${valuesIn(this.min)}, not ${values.length}`]
    if (values.length > this.max) return [`${name} must have at most ${valuesIn(this.max)}, not ${values.length}`]
    return values.flatMap((item) => this.value.check(name, item, known))
  }

  /* Several values are added to those that the object has, texts to those in other languages, and
     anything else replaces the one it has */
  write(object: object, name: string, value: OneOrMore<Written> | null | undefined, writer: IWriter): void {
    if (this.on === null || this.how === 'derived') return
    const key = this.on ?? name
    const values = list(value).filter(isPresent).flatMap((item) => this.value.write(item, writer))
    if (values.length === 0) return
    const target = object as Record<string, any>
    if (this.how === 'ordered') target[key] = values
    else if (Array.isArray(values[0])) for (const [language, text] of values as [string, string][]) target[key].set(language, text)
    else if (this.how === 'many') for (const item of values) target[key].add(item)
    /* It has no setter when the object can have several, though a file has one */
    else if (!Reflect.set(target, key, values[0])) target[key].add(values[0])
  }
}

const valuesIn = (count: number) => `${count} ${count === 1 ? 'value' : 'values'}`

/* Whether it has a value: one left empty has none */
export const isPresent = <Value>(value: Value): value is NonNullable<Value> => value !== null && value !== undefined && value !== ''

/* One value, which has to be there */
export const required = <Written, const Name extends On = undefined>(path: string, value: Value<Written>, on?: Name) => new Property(path, value, 'required', on)

export const optional = <Written, const Name extends On = undefined>(path: string, value: Value<Written>, on?: Name) => new Property(path, value, 'optional', on)

/* Any number, in no order: alone, or as a list */
export const many = <Written, const Name extends On = undefined>(path: string, value: Value<Written>, on?: Name) => new Property(path, value, 'many', on)

/* The same, in the order that they are written */
export const ordered = <Written, const Name extends On = undefined>(path: string, value: Value<Written>, on?: Name) => new Property(path, value, 'ordered', on)

/* Worked out from the rest of the site, so it can't be written */
export const derived = (path: string) => new Property<undefined, 'derived', null>(path, undefined as never, 'derived', null)
