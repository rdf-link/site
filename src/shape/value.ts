/* The kinds of value that properties have. Each says how it is checked, as written in a file,
   and what it is written as on an object of @rdf-link/object. */
import type { File, Format } from '@rdf-link/object/file'
import { Page, type Author, type Collection } from '@rdf-link/object/page'
import { PAGE, RDF } from '@rdf-link/vocabulary'
import type { DataFactory, Store, Term } from 'n3'
import { isDate, withSeconds } from '../utils/date.ts'
import type { ByLanguage } from '../utils/language.ts'
import { plainText, renderMarkdown } from '../utils/markdown.ts'
import { isObject } from '../utils/object.ts'
import { matches, named, oneOf, rule, show, suggestion, text, then, type Check } from './rule.ts'
import type { Shape } from './shape.ts'

/* A class of objects, which wrap a term of a dataset */
export type ObjectOf<Thing> = new (term: any, dataset: Store, factory: typeof DataFactory) => Thing

/* The rest of the site, for a value that refers to it. In rdf/writer.ts */
export interface IWriter {
  /* That of the text of the page that is written */
  language: string
  /* The full address of one on the site */
  address: (url: string) => string
  author: (name: string) => Author
  /* None when the site doesn't have it, or the page is left out */
  collection: (name: string) => Collection[]
  page: (url: string) => Page[]
  /* The addresses of a page, or of a link by its name or address */
  referred: (name: string) => string[]
  /* The same, with a link that the site has for a page rather than the page, as it can have an icon */
  navigated: (name: string) => string[]
  /* The class of a type, by its name */
  typeClass: (name: string) => string
  format: (extension: string) => Format
  file: (url: string) => File
  /* The same, with what there is to say of the file */
  describedFile: (url: string) => File
  as: <Thing>(Kind: ObjectOf<Thing>, term: string | Term) => Thing
  /* Something new, without an address */
  create: <Thing>(shape: Shape<Thing, any>, values: object) => Thing
}

type Write<Written> = (value: Written, writer: IWriter) => unknown[]

export class Value<Written> {
  /* Only for TypeScript, to work out the types of what is written */
  declare readonly written: Written
  readonly check: Check
  /* None, one or more for each that is written */
  readonly write: Write<Written>

  constructor(check: Check, write: Write<Written> = (value) => [value]) {
    this.check = check
    this.write = write
  }
}

/* Each text with its language */
function textsOf(value: ByLanguage, { language }: IWriter): [string, string][] {
  return typeof value === 'string' ? [[language, value]] : Object.entries(value)
}

/* Literals */

export const Text = new Value<string>(text)

export const Bool = new Value<boolean>(rule('true or false', (value) => typeof value === 'boolean'))

export const Count = new Value<number>(rule('a whole number, from 1', (value) => Number.isInteger(value) && Number(value) >= 1))

export const HeadingLevel = new Value<number>(rule('a heading level, from 1 to 6', (value) => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 6))

/* With seconds, if it has a time, which RDF needs */
export const Day = new Value<string>(rule('a date, such as 2026-12-21 or 2026-12-21T16:30:00Z', isDate), (date) => [withSeconds(date)])

const languageTag = matches('a language tag, such as en or pt-BR', /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/)

export const LanguageTag = new Value<string>(languageTag)

/* Text in the language of its page */
export const PageText = new Value<string>(text, textsOf)

export const Tag = new Value<string>(text, (string, { language: lang }) => [{ string, lang }])

/* The same as text, without its markup */
export const PlainMarkdown = new Value<string>(text, (value, { language }) => [[language, plainText(renderMarkdown(value))]])

/* Text in the language of its page, or in several, by their tags */
export const PerLanguage = new Value<ByLanguage>((name, value, known) => {
  if (!isObject(value)) return text(name, value, known)
  const texts = Object.entries(value)
  if (texts.length === 0) return [`${name} must have at least 1 value, not 0`]
  return texts.flatMap(([tag, item]) => (languageTag(tag, tag, known).length === 0
    ? text(`${name}: ${tag}`, item, known)
    : [`${name}: ${tag} must be a language tag, such as en or pt-BR`]))
}, textsOf)

/* The name of a term, such as Draft */
export const term = <const Name extends string>(terms: Record<Name, string>, ...names: Name[]) =>
  new Value<Name>(oneOf(...names), (name) => [terms[name]])

/* Addresses, as they are written */

export const FullAddress = new Value<string>(matches('a full address, such as https://example.org/', /^https?:\/\/\S+$/))

export const SiteAddress = new Value<string>(matches('a full address without a / at its end, such as https://example.org', /^https?:\/\/\S*[^\s/]$/))

export const PageAddress = new Value<string>(matches('an address on this site, such as /articles', /^\/([^\s?#]*[^\s?#/])?$/))

export const FileAddress = new Value<string>(matches('the address of a file on this site, such as /feed.xml', /^\/([^\s?#/]+\/)*[^\s?#/]+\.[a-z0-9]+$/))

export const LinkAddress = new Value<string>(matches(
  'an address on this site, such as /feed.xml, a place in the page, such as #body, or a full address, such as https://example.org/',
  /^(\/(?!\/)([^\s?#]*[^\s?#/])?|#[^\s#]+|https?:\/\/\S+)$/,
))

/* What the site has, by its name or address */

/* One of the site has to be there. Those elsewhere aren't looked for */
const file = then(
  matches('an address on this site, such as /img/photo.jpg, or a full one, such as https://example.org/photo.jpg', /^(\/(?!\/)|https?:\/\/)\S+$/),
  (name, value, { files }) => {
    const address = String(value).replace(/[?#].*$/, '')
    return !address.startsWith('/') || files.has(address) ? [] : [`${name} names ${address}, which is not a file in asset`]
  },
)

export const FileAt = new Value<string>(file, (url, writer) => [writer.file(url)])

/* One that the site is described with, rather than one of its pages */
export const SiteFile = new Value<string>(file, (url, writer) => [writer.describedFile(url)])

/* The part of a file that shows, which its RDF has no place for */
export const Icon = new Value<string>((name, value, known) => [
  ...file(name, value, known),
  ...(/#(?!root$)/.test(String(value)) ? [`${name} can only show the part of a file with the id root, not ${show(value)}`] : []),
], (url, writer) => [writer.describedFile(url)])

export const AuthorNamed = new Value<string>(named('an author in data/author.yml', (name, { authors }) => authors.has(name)), (name, writer) => [writer.author(name)])

const page = named('a page on this site', (url, { pages }) => pages.has(url))

export const PageAt = new Value<string>(page, (url, writer) => writer.page(url))

const reference = named('the address of a page on this site, or a link in data/link.yml', (name, { pages, links }) => pages.has(name) || links.has(name))

/* The address of what it refers to */
export const Reference = new Value<string>(reference, (name, writer) => writer.referred(name))

const pagesAt = (addresses: string[], writer: IWriter) => addresses.map((address) => writer.as(Page, address))

/* The page, or the link, that it refers to */
export const LinkTo = new Value<string>(reference, (name, writer) => pagesAt(writer.referred(name), writer))

export const NavigationTo = new Value<string>(reference, (name, writer) => pagesAt(writer.navigated(name), writer))

export const CollectionNamed = new Value<string>(
  named('a collection, or a series, of this site', (name, { collections }) => collections.has(name)),
  (name, writer) => writer.collection(name),
)

export const PageCollectionNamed = new Value<string>(
  named('a collection of pages, or a series, of this site', (name, { pageCollections }) => pageCollections.has(name)),
  (name, writer) => writer.collection(name),
)

/* The templates that any page can name, besides the site's own, which come first. They are in
   template/default */
export const DEFAULT_TEMPLATES = ['bookmarks', 'home', 'not-found'] as const
export type DefaultTemplate = typeof DEFAULT_TEMPLATES[number]

export const TemplateNamed = new Value<string>(named(`a file in template, or one of ${DEFAULT_TEMPLATES.join(', ')}`, (name, { templates }) => templates.has(name)))

/* The formats that a page can have, by extension. HTML is first, and every page has it */
export const PAGE_FORMATS = ['html', 'md', 'ttl'] as const

export const PageFormat = new Value<typeof PAGE_FORMATS[number]>(oneOf(...PAGE_FORMATS), (extension, writer) => [writer.format(extension)])

export const PageType = new Value<string>((name, value, known) => oneOf(...known.pageTypes)(name, value, known))

/* Every page is a Page, so an override for that type would be for all of them */
export const TargetType = new Value<string>((name, value, known) => (value === 'Page'
  ? [`${name} can't be Page, as every page is one: set its properties in pageDefaults itself`]
  : oneOf(...known.pageTypes.filter((type) => type !== 'Page'))(name, value, known)), (name, writer) => [writer.typeClass(name)])

export const isClassAddress = (value: unknown): value is string => typeof value === 'string' && /^https?:\/\/\S+$/.test(value)

export const MemberType = new Value<string>((name, value, known) => rule(
  `one of ${known.memberTypes.join(', ')}, or the full address of a class, such as https://schema.org/Event`,
  (written) => known.memberTypes.some((type) => type === written) || isClassAddress(written),
)(name, value, known), (name, writer) => [writer.typeClass(name)])

/* Things written in place */

/* One of a shape, without an address */
export const nested = <Written extends object>(shape: Shape<any, any> & { written: Written }) =>
  new Value<Written>((name, value, known) => shape.check(name, value, known), (value, writer) => [writer.create(shape, value)])

/* Another page, by its url, with what is said of it */
export const pageWith = <Written extends { url: string }>(shape: Shape<any, any> & { written: Written }) =>
  new Value<Written>((name, value, known) => shape.check(name, value, known), (value, writer) => writer.page(value.url).map((other) => {
    shape.write(other, value, writer)
    return other
  }))

/* The same, or its address alone */
export const pageOrPageWith = <Written extends { url: string }>(shape: Shape<any, any> & { written: Written }) => {
  const whole = pageWith(shape)
  return new Value<string | Written>((name, value, known) => (typeof value === 'string' ? [] : whole.check(name, value, known)),
    (value, writer) => (typeof value === 'string' ? writer.page(value) : whole.write(value, writer)))
}

/* The terms that search can filter by: names, or what each is called, by name */
export const filters = <const Name extends string>(...names: Name[]) => {
  const name = oneOf(...names)
  return new Value<Name | Partial<Record<Name, string | null>>>((key, value, known) => {
    if (!isObject(value)) return name(key, value, known)
    return Object.entries(value).flatMap(([filter, label]) => {
      if (!(names as string[]).includes(filter)) return [`${key}: ${filter} is not a property it can have${suggestion(filter, names)}`]
      return label === null ? [] : text(`${key}: ${filter}`, label, known)
    })
  }, (value) => (typeof value === 'string' ? [value] : Object.keys(value)).map((filter) => (filter === 'type' ? RDF.type : PAGE[filter as 'tag'])))
}
