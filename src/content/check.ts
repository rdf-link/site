/* Checks what is written in a site's files before anything is built from it:
   that every property is one of the ontologies, with the kind of value it
   takes, and that the pages and authors it names exist. A property left empty
   is fine, unless it is required. */
import { FILTERS } from '../constant/mod.ts'
import { DEFAULT_TYPES, typeName } from '../data/mod.ts'
import { BOOKMARKS_PAGE, collectionPages, collectionPageUrl, collectionsOf, defaultCollection, FEED, HOME_PAGE, isDefaultLink, linksOf, MEMBER_TYPES, NOT_FOUND_PAGE, PAGE_TYPES, ROBOTS } from '../template/mod.ts'
import { timestamp } from '../utils/date.ts'
import { listReferences } from '../utils/markdown.ts'
import type { Datatype, ICollectionEntry, IConfig, IDescribed, IFrontMatter, ILinkEntry, IPage, IPropertyEntry, ISiteFiles, ITypeEntry, ValueClass } from '../type/mod.ts'

/* A mistake in a site's files, rather than in this package */
export class SiteError extends Error {}

/* What a site has, for the checks of what names it */
interface IKnown {
  pages: Set<unknown>
  /* By name and by address */
  links: Set<unknown>
  authors: Set<unknown>
  /* With the series */
  collections: Set<unknown>
  /* Those of them whose members are pages */
  pageCollections: Set<unknown>
  /* The declared types, by name: those that every site has, and its own */
  types: Record<string, unknown>
}

/* The problems with a value, each starting with the name of its property */
type Check = (name: string, value: unknown, known: IKnown) => string[]

const show = (value: unknown) => {
  const text = JSON.stringify(value) ?? String(value)
  return text.length > 60 ? `${text.slice(0, 57)}...` : text
}

const rule = (expected: string, test: (value: unknown) => boolean): Check =>
  (name, value) => (test(value) ? [] : [`${name} must be ${expected}, not ${show(value)}`])

const matches = (expected: string, pattern: RegExp) => rule(expected, (value) => typeof value === 'string' && pattern.test(value))

const oneOf = (...values: string[]) => rule(values.length > 1 ? `one of ${values.join(', ')}` : String(values[0]),
  (value) => typeof value === 'string' && values.includes(value))

/* YAML reads 1.0 as a number, which would show as 1 */
const text: Check = (name, value) => (typeof value === 'string' ? []
  : [`${name} must be text${typeof value === 'object' ? '' : ', in quotes'}, not ${show(value)}`])

const boolean = rule('true or false', (value) => typeof value === 'boolean')

const level = rule('a heading level, from 1 to 6', (value) => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 6)

const count = rule('a whole number, from 1', (value) => Number.isInteger(value) && Number(value) >= 1)

const date = rule('a date, such as 2026-12-21 or 2026-12-21T16:30:00Z', isDate)

const language = matches('a language tag, such as en or pt-BR', /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/)

const path = matches('an address on this site, such as /articles', /^\/([^\s?#]*[^\s?#/])?$/)

const linkUrl = matches('an address on this site, such as /feed.xml, a place in the page, such as #body, or a full address, such as https://example.org/', /^(\/(?!\/)[^\s#]*|#[^\s#]+|https?:\/\/\S+)$/)

const filePath = matches('the address of a file on this site, such as /feed.xml', /^\/([^\s?#/]+\/)*[^\s?#/]+\.[a-z0-9]+$/)

const fullUrl = matches('a full address, such as https://example.org/', /^https?:\/\/\S+$/)

const fileUrl = matches('an address on this site, such as /img/photo.jpg, or a full one, such as https://example.org/photo.jpg', /^(\/(?!\/)|https?:\/\/)\S+$/)

const siteUrl = matches('a full address without a / at its end, such as https://example.org', /^https?:\/\/\S*[^\s/]$/)

const entryName = /^[a-z0-9-]+$/

/* Text that names something the site has */
const named = (what: string, exists: (value: unknown, known: IKnown) => boolean): Check => (name, value, known) => {
  const problems = text(name, value, known)
  if (problems.length > 0) return problems
  return exists(value, known) ? [] : [`${name} names ${value}, which is not ${what}`]
}

const author = named('an author in data/author.yml', (value, { authors }) => authors.has(value))

const page = named('a page on this site', (value, { pages }) => pages.has(value))

const reference = named('the address of a page on this site, or a link in data/link.yml',
  (value, { pages, links }) => pages.has(value) || links.has(value))

const isClassAddress = (value: unknown) => typeof value === 'string' && /^https?:\/\/\S+$/.test(value)

const memberType: Check = (name, value, known) => {
  const types = [...new Set([...MEMBER_TYPES, ...Object.keys(known.types)])].sort()
  return rule(`one of ${types.join(', ')}, or the full address of a class, such as https://schema.org/Event`,
    (written) => (typeof written === 'string' && types.includes(written)) || isClassAddress(written))(name, value, known)
}

/* Whether a type is declared to be one of page */
const isDeclaredPage = (declared: unknown) => entriesOf(declared).subClassOf === 'Page'

const pageType: Check = (name, value, known) =>
  oneOf(...[...PAGE_TYPES, ...Object.keys(known.types).filter((key) => isDeclaredPage(known.types[key]))].sort())(name, value, known)

const collection = named('a collection, or a series, of this site', (value, { collections }) => collections.has(value))

const pageCollection = named('a collection of pages, or a series, of this site', (value, { pageCollections }) => pageCollections.has(value))

const listOf = (check: Check): Check => (name, value, known) => (Array.isArray(value)
  ? value.flatMap((item) => check(name, item, known))
  : [`${name} must be a list, not ${show(value)}`])

const oneOrMore = (check: Check): Check => (name, value, known) =>
  (Array.isArray(value) ? value : [value]).flatMap((item) => check(name, item, known))

const either = (isFirst: (value: unknown) => boolean, first: Check, second: Check): Check => (name, value, known) =>
  (isFirst(value) ? first : second)(name, value, known)

/* A set of properties, each with its check */
const properties = (checks: Record<string, Check>, ...required: string[]): Check => (name, value, known) => {
  const prefix = name && `${name}: `
  if (!isObject(value)) return [`${prefix}must have properties, not be ${show(value)}`]
  return [
    ...required.filter((key) => value[key] === undefined || value[key] === null || value[key] === '')
      .map((key) => `${prefix}${key} is missing`),
    ...Object.entries(value).flatMap(([key, item]) => {
      const check = Object.hasOwn(checks, key) ? checks[key] : undefined
      if (!check) return [`${prefix}${key} is not a property it can have${suggestion(key, Object.keys(checks))}`]
      return item === null ? [] : check(`${prefix}${key}`, item, known)
    }),
  ]
}

/* The properties of each kind of thing, terms of the page and site ontologies */
export const PAGE = {
  about: oneOrMore(fullUrl),
  author,
  citation: oneOrMore(reference),
  collection,
  contribution: oneOrMore(properties({ author, description: text }, 'author', 'description')),
  dateCreated: date,
  dateIssued: date,
  dateModified: date,
  description: text,
  headingStyle: oneOf('Numbered'),
  image: fileUrl,
  imageDescription: text,
  inFeed: boolean,
  inSearch: boolean,
  inSitemap: boolean,
  isReplacedBy: reference,
  language,
  outlineMaxLevel: level,
  outlineMinLevel: level,
  pageSize: count,
  parent: listOf(page),
  priorVersion: oneOrMore(either((value) => typeof value === 'string', text, properties({ version: text, url: text }, 'url'))),
  published: boolean,
  related: oneOrMore(reference),
  script: oneOrMore(text),
  status: oneOf('Draft', 'Stable', 'Archived'),
  tag: oneOrMore(text),
  title: text,
  translation: oneOrMore(properties({ language, url: text }, 'language', 'url')),
  type: pageType,
  url: path,
  version: text,
} satisfies Record<keyof IFrontMatter, Check>

/* The page's own type says whether it needs a collection, and what other
   properties it has. Without one, it is an Article */
const markdownPage: Check = (name, value, known) => {
  const { type: written } = entriesOf(value)
  const declared = Object.hasOwn(known.types, String(written)) ? known.types[String(written)] : undefined
  return entryOf(isDeclaredPage(declared) ? declared : undefined, PAGE, 'title', ...(written === 'CollectionPage' ? ['collection'] : []))(name, value, known)
}

export const COLLECTION = {
  description: text,
  memberType,
  title: text,
} satisfies Record<keyof ICollectionEntry, Check>

export const ENTRY = {
  description: text,
  title: text,
  url: linkUrl,
} satisfies Record<keyof IDescribed, Check>

/* The checks of the values of each datatype, and of each class */
const DATATYPES: Record<Datatype, Check> = {
  Boolean: boolean,
  Date: date,
  File: fileUrl,
  Markdown: text,
  Number: rule('a number', Number.isFinite),
  Text: text,
  Url: linkUrl,
}

const CLASSES: Record<ValueClass, Check> = { Page: page }

const PROPERTY = {
  class: oneOf(...Object.keys(CLASSES)),
  datatype: oneOf(...Object.keys(DATATYPES)),
  label: text,
  multiple: boolean,
  path: fullUrl,
  required: boolean,
} satisfies Record<keyof IPropertyEntry, Check>

/* With either a datatype or a class */
const ownProperty: Check = (name, value, known) => {
  const found = properties(PROPERTY, 'path')(name, value, known)
  if (!isObject(value)) return found
  if (value.datatype && value.class) return [...found, `${name}: has both a datatype and a class, and can only have one`]
  return value.datatype || value.class ? found : [...found, `${name}: datatype is missing, or class`]
}

/* Without those that every page, or every entry, has already */
const ownProperties = (isPage: boolean): Check => (name, value, known) => {
  if (!isObject(value)) return [`${name} must have properties, not be ${show(value)}`]
  /* A page's content is its Markdown */
  const taken = isPage ? [...Object.keys(PAGE), 'content'] : Object.keys(ENTRY)
  return Object.entries(value).flatMap(([key, item]) => {
    if (taken.includes(key)) return [`${name}: ${key} is a property that every ${isPage ? 'page' : 'type'} has already`]
    if (!/^[a-z][A-Za-z0-9]*$/.test(key)) return [`${name}: ${key} must be a name of letters and digits, starting with a lowercase letter`]
    return ownProperty(`${name}: ${key}`, item, known)
  })
}

const TYPE = {
  class: fullUrl,
  property: ownProperties(false),
  subClassOf: oneOf('Page'),
} satisfies Record<keyof ITypeEntry, Check>

const ownType: Check = (name, value, known) =>
  properties({ ...TYPE, property: ownProperties(isDeclaredPage(value)) }, 'class')(name, value, known)

/* An entry with the properties that its type declares, which may have mistakes of
   their own, and those given */
function entryOf(declared: unknown, more: Record<string, Check> = {}, ...required: string[]): Check {
  const own = Object.entries(entriesOf(entriesOf(declared).property)).map(([name, property]) => ({ name, ...entriesOf(property) } as { name: string } & Partial<IPropertyEntry>))
  const values: Record<string, Check> = { ...DATATYPES, ...CLASSES }
  const checks = own.map(({ name, multiple, ...property }): [string, Check] => {
    const kind = String(property.class ?? property.datatype)
    const check = Object.hasOwn(values, kind) ? values[kind]! : () => []
    return [name, multiple ? oneOrMore(check) : check]
  })
  return properties({ ...Object.fromEntries(checks), ...more }, ...required, ...own.filter((property) => property.required === true).map(({ name }) => name))
}

const { type, url, ...SITE_PAGE } = PAGE

const { title, ...DEFAULTS } = SITE_PAGE

export const SITE = {
  author,
  codeLicense: reference,
  copyrightNotice: text,
  defaults: listOf(properties({ ...DEFAULTS, pageType: type })),
  description: text,
  disallowedUserAgent: oneOrMore(text),
  favicon: text,
  feed: properties({ ...SITE_PAGE, collection: oneOrMore(pageCollection), url: filePath }),
  footerNavigation: listOf(reference),
  headerNavigation: listOf(reference),
  image: fileUrl,
  imageDescription: text,
  logo: text,
  notFoundPage: properties({ ...SITE_PAGE, type, url: oneOf(NOT_FOUND_PAGE.url) }),
  repository: fullUrl,
  robots: properties({ ...SITE_PAGE, url: oneOf(ROBOTS.url) }),
  searchFilter: listOf(oneOf(...Object.keys(FILTERS))),
  stylesheet: oneOrMore(text),
  themeColor: text,
  title: text,
  touchIcon: text,
  url: siteUrl,
} satisfies Record<keyof IConfig, Check>

/* Whether every site has a type with that name, declared or not */
const isDefaultType = (name: string) => MEMBER_TYPES.includes(name) || Object.hasOwn(DEFAULT_TYPES, name)

/* Throws an error that lists every problem, with the file it is in */
export function checkSite(files: ISiteFiles): void {
  const { feed, robots } = entriesOf(files.config)
  const collections = collectionsOf(entriesOf(files.collection) as Record<string, Partial<ICollectionEntry> | null>)
  const series = Object.keys(entriesOf(files.series))
  const ownTypes = Object.fromEntries(Object.entries(files.types).map(([file, data]) => [typeName(file), data]))
  const types: Record<string, unknown> = { ...ownTypes, ...DEFAULT_TYPES }
  /* Whether its members are the site's own data */
  const isOwn = (value: unknown) => isClassAddress(value) || (Object.hasOwn(ownTypes, String(value)) && !isDeclaredPage(types[String(value)]) && !isDefaultType(String(value)))
  const isPages = (value: unknown) => PAGE_TYPES.includes(String(value)) || (Object.hasOwn(types, String(value)) && isDeclaredPage(types[String(value)]))
  const ownPages = files.pages.map(({ url: address, data }) => ({ ...entriesOf(data), url: address }) as IPage)
  const shownPages = [...ownPages, ...collectionPages(ownPages, collections)]
  const known: IKnown = {
    pages: new Set([HOME_PAGE.url, NOT_FOUND_PAGE.url, BOOKMARKS_PAGE.url,
      feed !== null && (entriesOf(feed).url ?? FEED.url), robots !== null && ROBOTS.url,
      ...shownPages.map((item) => item.url)]),
    collections: new Set([...Object.keys(collections), ...series]),
    pageCollections: new Set([...Object.entries(collections).filter(([, entry]) => isPages(entry.memberType)).map(([name]) => name), ...series]),
    types,
    links: new Set(),
    authors: new Set(Object.keys(entriesOf(files.author))),
  }

  /* Not checked yet to be what their types say, which linksOf can take */
  const config = entriesOf(files.config) as unknown as IConfig
  const links = linksOf(config, (name) => collectionPageUrl(shownPages, name), entriesOf(files.link) as Record<string, ILinkEntry | null>, (url) => known.pages.has(url))
  for (const [name, link] of Object.entries(links)) known.links.add(name).add(link.url)

  /* With the properties of its default, if it has one */
  const link: Check = (name, value) => {
    if (value === null && isDefaultLink(name, config)) return []
    const entry = isObject(value) ? links[name] : value
    const found = entryOf(DEFAULT_TYPES.Link)(name, entry, known)
    return isObject(entry) && entry.url && !entry.title && !known.pages.has(entry.url) ? [...found, `${name}: title is missing`] : found
  }

  /* The site's own data is in the file with the collection's name */
  const collectionEntry: Check = (name, value) => {
    const defaults = defaultCollection(name)
    if (value === null && defaults) return []
    const entry = isObject(value) ? collections[name]! : value
    const found = properties(COLLECTION, 'title', 'memberType')(name, entry, known)
    if (!isObject(entry) || found.length > 0) return found
    if (defaults && entry.memberType !== defaults.memberType) return [`${name}: memberType must be ${defaults.memberType}, not ${show(entry.memberType)}`]
    return isOwn(entry.memberType) && !Object.hasOwn(files.own, name) ? [`${name}: its members are missing, in data/${name}.yml`] : []
  }

  const problems: string[] = []
  const add = (file: string, found: string[]) => problems.push(...found.map((problem) => `${file}: ${problem}`))
  const addEntries = (file: string, data: unknown, check: Check) => {
    if (!isObject(data)) {
      add(file, [`must have entries by name, not be ${show(data)}`])
      return
    }
    for (const [name, entry] of Object.entries(data)) {
      if (!entryName.test(name)) add(file, [`${name} must be a name of lowercase letters, digits and hyphens`])
      add(file, check(name, entry, known))
    }
  }

  add('config.md', properties(SITE, 'title', 'url')('', files.config, known))
  addEntries('data/author.yml', files.author, entryOf(DEFAULT_TYPES.Author))
  addEntries('data/collection.yml', files.collection, collectionEntry)
  addEntries('data/link.yml', files.link, link)
  addEntries('data/page-series.yml', files.series, entryOf(DEFAULT_TYPES.PageSeries))
  for (const [file, data] of Object.entries(files.types)) {
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(file)) add(`type/${file}.yml`, ['its name must have only lowercase letters, digits and hyphens, such as music-event.yml'])
    if (isDefaultType(typeName(file))) add(`type/${file}.yml`, [`${typeName(file)} is already the name of a type that every site has`])
    add(`type/${file}.yml`, ownType('', data, known))
  }
  for (const [file, template] of Object.entries(files.templates)) {
    const name = file.replace(/\.\w+$/, '')
    if (!Object.hasOwn(files.types, name)) add(`template/${file}`, [`its type is missing, in type/${name}.yml`])
    if (typeof template !== 'function') add(`template/${file}`, ['must export a function by default'])
  }
  add('data/page-series.yml', series.filter((name) => Object.hasOwn(collections, name)).map((name) => `${name} is already the name of a collection`))
  for (const [name, data] of Object.entries(files.own)) {
    const memberTypeName = collections[name]?.memberType
    if (isOwn(memberTypeName)) addEntries(`data/${name}.yml`, data, entryOf(ownTypes[String(memberTypeName)], ENTRY, 'title'))
    else add(`data/${name}.yml`, [`data/collection.yml has no collection ${name} with a type of the site's own, or the address of a class, as its memberType`])
  }
  for (const { file, data, body } of files.pages) {
    add(file, markdownPage('', data, known))
    if (isObject(data)) add(file, dateOrder(data))
    for (const { written, reference: { name }, wrong } of listReferences(body)) {
      if (!known.collections.has(name)) add(file, [`{{ list ${written} }} names ${name}, which is not a collection, or a series, of this site`])
      add(file, wrong.map((option) => `{{ list ${written} }} has ${option}, which is not an option, such as limit=5`))
    }
  }

  if (problems.length > 0) {
    throw new SiteError(`The site has ${problems.length === 1 ? 'a problem' : `${problems.length} problems`}:\n${problems.map((problem) => `- ${problem}`).join('\n')}`)
  }
}

/* By day when either has no time */
function dateOrder({ dateIssued, dateModified }: Record<string, unknown>): string[] {
  if (!isDate(dateIssued) || !isDate(dateModified)) return []
  const length = Math.min(dateIssued.length, dateModified.length) === 10 ? 10 : undefined
  return timestamp(dateModified.slice(0, length)) < timestamp(dateIssued.slice(0, length))
    ? [`dateModified, ${dateModified}, is before dateIssued, ${dateIssued}`] : []
}

/* A time needs its offset, such as Z, and the day has to exist */
function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/.test(value)) return false
  const day = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return !Number.isNaN(timestamp(value)) && !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value.slice(0, 10)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const entriesOf = (value: unknown): Record<string, unknown> => (isObject(value) ? value : {})

/* The property that a misspelled one is most like, when it is close */
function suggestion(key: string, names: string[]): string {
  const [closest] = names.map((name) => ({ name, distance: distance(key.toLowerCase(), name.toLowerCase()) }))
    .filter((candidate) => candidate.distance <= 2)
    .sort((a, b) => a.distance - b.distance)
  return closest ? `. Did you mean ${closest.name}?` : ''
}

/* How many letters to add, remove or replace to get from one to the other */
function distance(from: string, to: string): number {
  let row = Array.from({ length: to.length + 1 }, (_, index) => index)
  for (let i = 1; i <= from.length; i++) {
    const next = [i]
    for (let j = 1; j <= to.length; j++) {
      next.push(Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (from[i - 1] === to[j - 1] ? 0 : 1)))
    }
    row = next
  }
  return row[to.length]!
}
