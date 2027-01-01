/* A property of a type, as its model declares it, with the terms of SHACL as its keys. */
import { OptionalFrom, SetFrom, TermFrom, type TermWrapper } from '@rdfjs/wrapper'
import { list } from '../utils/list.ts'
import { inWords } from '../utils/words.ts'
import { KINDS, type Datatype, type IKind } from './kind.ts'

export type Declaration = Record<string, unknown>

/* The kind of one whose values are things, rather than literals, which are named by their address, or
   as Names says */
const THING = { is: 'an address, or a name, without spaces', test: KINDS.Url.test }

/* What makes a thing an object of its type, or else of one of those that a property is for */
export type ToObject = (thing: TermWrapper, classes: string[]) => TermWrapper

export class Property {
  readonly name: string
  readonly path: string
  /* What its values are: literals of a datatype, or things of classes, by the names of their types */
  readonly datatype: Datatype | undefined
  readonly classes: string[]
  /* What it is called, such as start date */
  readonly label: string
  readonly min: number
  readonly max: number
  /* Whether its values are in order */
  readonly isOrdered: boolean
  /* Whether it is worked out from the rest of the site, rather than written */
  readonly isDerived: boolean
  /* Whether only this package needs it, so that no Turtle has it */
  readonly isInternal: boolean

  constructor(name: string, { class: classes, datatype, derived, internal, label, maxCount, minCount, ordered, path }: Declaration) {
    this.name = name
    this.path = String(path)
    this.datatype = datatype as Datatype | undefined
    this.classes = list(classes).map(String)
    this.label = String(label ?? inWords(name))
    this.min = Number(minCount ?? 0)
    this.max = Number(maxCount ?? Infinity)
    this.isOrdered = ordered === true
    this.isDerived = derived === true
    this.isInternal = internal === true
  }

  /* Undefined for one whose values are things */
  get kind(): IKind | undefined {
    return this.datatype && KINDS[this.datatype]
  }

  /* What each value has to be in YAML */
  get written(): Pick<IKind, 'is' | 'test'> {
    return this.kind ?? THING
  }

  /* In the JSON-LD context. The names of things are addresses by then */
  get term(): object {
    return {
      '@id': this.path,
      ...(this.datatype === 'LangString' ? { '@container': '@language' } : this.datatype === 'Json' ? { '@type': '@json' } : { '@type': this.kind?.datatypes[0] ?? '@id' }),
      ...(this.isOrdered && { '@container': '@list' }),
    }
  }

  /* The values that a thing has, whatever its object */
  of(thing: TermWrapper, toObject: ToObject): unknown[] {
    return [...SetFrom.subjectPredicate(thing, this.path, this.#as(toObject), TermFrom.instance as any)]
  }

  /* How an object has it: a value, or undefined, when there is one at most, and a set otherwise */
  accessor(toObject: ToObject): PropertyDescriptor {
    const { max, path } = this
    const as = this.#as(toObject)
    return max === 1
      ? { get(this: TermWrapper) { return OptionalFrom.subjectPredicate(this, path, as) } }
      : { get(this: TermWrapper) { return SetFrom.subjectPredicate(this, path, as, TermFrom.instance as any) } }
  }

  #as(toObject: ToObject): any {
    return this.kind?.as ?? ((term: TermWrapper) => toObject(term, this.classes))
  }
}
