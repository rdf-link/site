/* The types that a site declares itself, in its type folder. A declaration has the terms of
   SHACL as its keys: each type becomes terms of the JSON-LD context, a shape, and a class of
   objects. */
import { File } from '@rdf-link/object/file'
import { CollectionPage, Page } from '@rdf-link/object/page'
import { ResourceDate } from '@rdf-link/object/resource'
import { XSD } from '@rdf-link/vocabulary'
import { LiteralAs, NamedNodeAs, OptionalFrom, SetFrom, TermAs, TermFrom, type TermWrapper } from '@rdfjs/wrapper'
import { SiteError } from '../utils/error.ts'
import { plainText, renderMarkdown } from '../utils/markdown.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { suggestion } from '../utils/suggestion.ts'
import { inWords, typeName } from '../utils/words.ts'
import { Entry } from './entry.ts'

interface IKind {
  /* Those of its literals. It has none when it refers to something */
  datatypes: string[]
  /* What an object has for one */
  as: Parameters<typeof SetFrom.subjectPredicate<any>>[2]
  /* That as structured data has it: the same, by default */
  json?: (value: any) => unknown
}

const addressOf = ({ value }: { value: string }) => value

/* By datatype, or by class */
const KINDS = {
  Boolean: { datatypes: [XSD.boolean], as: LiteralAs.boolean },
  Date: { datatypes: [XSD.date, XSD.dateTime], as: ResourceDate.as, json: ({ text }: ResourceDate) => text },
  File: { datatypes: [], as: TermAs.instance(File), json: addressOf },
  Integer: { datatypes: [XSD.integer], as: LiteralAs.number },
  /* With no datatype of its own */
  Markdown: { datatypes: [XSD.string], as: LiteralAs.string, json: (text: string) => plainText(renderMarkdown(text)) },
  Number: { datatypes: [XSD.double], as: LiteralAs.number },
  Page: { datatypes: [], as: TermAs.instance(Page), json: addressOf },
  Text: { datatypes: [XSD.string], as: LiteralAs.string },
  Url: { datatypes: [], as: NamedNodeAs.string },
} satisfies Record<string, IKind>

export type Kind = keyof typeof KINDS

const DATATYPES = Object.keys(KINDS).filter((name) => name !== 'Page')

/* A property that a type declares */
export class OwnProperty {
  readonly name: string
  readonly path: string
  readonly kind: Kind
  /* What it is called, such as start date */
  readonly label: string
  readonly min: number
  readonly max: number

  constructor(name: string, { class: referred, datatype, label, maxCount, minCount, path }: Record<string, unknown>) {
    this.name = name
    this.path = String(path)
    this.kind = (referred ?? datatype) as Kind
    this.label = String(label ?? inWords(name))
    this.min = Number(minCount ?? 0)
    this.max = Number(maxCount ?? Infinity)
  }

  get datatypes(): string[] {
    return KINDS[this.kind].datatypes
  }

  /* In the JSON-LD context */
  get term(): object {
    return { '@id': this.path, '@type': this.datatypes[0] ?? '@id' }
  }

  /* The values that an object of the type has, one or several */
  of(object: object): unknown[] {
    const value = (object as Record<string, unknown>)[this.name]
    if (this.max !== 1) return [...value as Set<unknown>]
    return value === undefined ? [] : [value]
  }

  /* The same, as structured data has them */
  json(object: object): unknown[] {
    const { json = (value: unknown) => value }: IKind = KINDS[this.kind]
    return this.of(object).map(json)
  }

  /* How an object has it: a value, or undefined, when there is one at most, and a set otherwise */
  get accessor(): PropertyDescriptor {
    const { max, path } = this
    const { as }: IKind = KINDS[this.kind]
    return max === 1
      ? { get(this: TermWrapper) { return OptionalFrom.subjectPredicate(this, path, as) } }
      : { get(this: TermWrapper) { return SetFrom.subjectPredicate(this, path, as, TermFrom.instance as any) } }
  }
}

/* The class of the objects of a type: what a page has, and each property that the type declares */
export type ObjectClass = new (...values: ConstructorParameters<typeof Page>) => Page & Record<string, unknown>

/* The default export of a file of a site's object folder: from the class of a type, one with
   more, such as what can be worked out from its properties */
export type IObjectExtension = (Declared: ObjectClass) => ObjectClass

/* Checked to be declared as it should: see problemsOf */
export class OwnType {
  /* Such as MusicEvent */
  readonly name: string
  /* That of its declaration, and its template, such as music-event */
  readonly file: string
  readonly class: string
  readonly isPage: boolean
  /* Those that it declares, in order */
  readonly properties: OwnProperty[]
  readonly Object: ObjectClass

  constructor(file: string, declaration: unknown, extend?: IObjectExtension) {
    const { class: address, property, subClassOf } = entriesOf(declaration)
    this.file = file
    this.name = typeName(file)
    this.class = String(address)
    this.isPage = subClassOf === 'Page'
    this.properties = Object.entries(entriesOf(property)).map(([name, item]) => new OwnProperty(name, entriesOf(item)))
    this.Object = this.#object(extend)
  }

  #object(extend: IObjectExtension | undefined): ObjectClass {
    const Declared = class extends (this.isPage ? CollectionPage : Entry) {} as unknown as ObjectClass
    for (const property of this.properties) Object.defineProperty(Declared.prototype, property.name, property.accessor)
    if (!extend) return Declared
    const Extended = extend(Declared)
    if (typeof Extended !== 'function' || !(Extended === Declared || Extended.prototype instanceof Declared)) throw new SiteError(`The object of the type ${this.name} must be a class that extends the one it is given`)
    return Extended
  }
}

/* What is wrong with a declaration, given the keys that things of the type have already */
export function problemsOf(declaration: unknown, taken: string[]): string[] {
  if (!isObject(declaration)) return ['must have the properties of a type']
  const { class: address, property, subClassOf } = declaration
  return [
    ...unknownKeys(declaration, ['class', 'subClassOf', 'property']),
    ...(isAddress(address) ? [] : ['class must be a full address, such as https://schema.org/Event']),
    ...(subClassOf === undefined || subClassOf === null || subClassOf === 'Page' ? [] : ['subClassOf can only be Page']),
    ...(property === undefined || property === null || isObject(property) ? [] : ['property must have properties, by name']),
    ...Object.entries(entriesOf(property)).flatMap(([name, item]) => propertyProblems(entriesOf(item), taken.includes(name), name).map((problem) => `property: ${name}: ${problem}`)),
  ]
}

function propertyProblems(item: Record<string, unknown>, isTaken: boolean, name: string): string[] {
  const { class: referred, datatype, label, maxCount, minCount, path } = item
  const isCount = (value: unknown, least: number) => value === undefined || value === null || (Number.isInteger(value) && Number(value) >= least)
  return [
    ...(isTaken ? ['every one has this property already'] : []),
    ...(/^[a-z][A-Za-z0-9]*$/.test(name) ? [] : ['must be a name of letters and digits, starting with a lowercase letter']),
    ...unknownKeys(item, ['path', 'datatype', 'class', 'minCount', 'maxCount', 'label']),
    ...(isAddress(path) ? [] : ['path must be a full address, such as https://schema.org/startDate']),
    ...(!datatype === !referred ? ['needs a datatype or a class, and only one of them'] : []),
    ...(!datatype || DATATYPES.includes(String(datatype)) ? [] : [`datatype must be one of ${DATATYPES.join(', ')}, not ${datatype}`]),
    ...(!referred || referred === 'Page' ? [] : ['class can only be Page']),
    ...(isCount(minCount, 0) ? [] : ['minCount must be a whole number, from 0']),
    ...(isCount(maxCount, 1) ? [] : ['maxCount must be a whole number, from 1']),
    ...(Number(minCount ?? 0) > Number(maxCount ?? Infinity) ? [`minCount, ${minCount}, is more than maxCount, ${maxCount}`] : []),
    ...(label === undefined || label === null || typeof label === 'string' ? [] : ['label must be text']),
  ]
}

const isAddress = (value: unknown) => typeof value === 'string' && /^https?:\/\/\S+$/.test(value)

export const unknownKeys = (values: object, known: string[]): string[] =>
  Object.keys(values).filter((key) => !known.includes(key)).map((key) => `${key} is not a property it can have${suggestion(key, known)}`)
