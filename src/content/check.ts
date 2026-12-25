/* Checks what is written in a site's files before anything is built from it:
   that every property is one of the ontologies, with the kind of value it
   takes, and that the pages and authors it names exist. A property left empty
   is fine, unless it is required. */
import { FILTERS } from '../constant/mod.ts'
import { BOOKMARKS_PAGE, COLLECTIONS, FEED, isDefaultLink, linksOf, NOT_FOUND_PAGE, ROBOTS } from '../template/mod.ts'
import { timestamp } from '../utils/date.ts'
import type { IConfig, IFrontMatter, ILink, ILinkEntry, ISiteFiles } from '../type/mod.ts'

/* A mistake in a site's files, rather than in this package */
export class SiteError extends Error {}

/* What a site has, for the checks of what names it */
interface IKnown {
  pages: Set<unknown>
  /* By name and by address */
  links: Set<unknown>
  authors: Set<unknown>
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
  memberType: oneOf('Article', 'Author', 'PageSeries'),
  outlineMaxLevel: level,
  outlineMinLevel: level,
  parent: listOf(page),
  priorVersion: oneOrMore(either((value) => typeof value === 'string', text, properties({ version: text, url: text }, 'url'))),
  published: boolean,
  related: oneOrMore(reference),
  script: oneOrMore(text),
  status: oneOf('Draft', 'Stable', 'Archived'),
  tag: oneOrMore(text),
  title: text,
  translation: oneOrMore(properties({ language, url: text }, 'language', 'url')),
  type: oneOf('Article', 'Collection', 'Documentation', 'Page'),
  url: path,
  version: text,
} satisfies Record<keyof IFrontMatter, Check>

/* Those that every site has have defaults, and can be left empty */
const collection: Check = (name, value, known) => {
  if (!Object.hasOwn(COLLECTIONS, name)) return properties(PAGE, 'title', 'url', 'memberType')(name, value, known)
  return value === null ? [] : properties(PAGE)(name, value, known)
}

export const AUTHOR = {
  authorBio: text,
  authorLink: oneOrMore(fullUrl),
  authorName: text,
  authorPicture: fileUrl,
}

export const LINK = {
  dateReferenced: date,
  icon: text,
  tag: oneOrMore(text),
  title: text,
  url: linkUrl,
} satisfies Record<keyof ILink, Check>

export const SERIES = {
  description: text,
  page: oneOrMore(page),
  title: text,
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
  feed: properties({ ...SITE_PAGE, memberType: oneOrMore(type), url: filePath }),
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

/* Throws an error that lists every problem, with the file it is in */
export function checkSite(files: ISiteFiles): void {
  const { feed, robots } = entriesOf(files.config)
  const known: IKnown = {
    pages: new Set([NOT_FOUND_PAGE.url, BOOKMARKS_PAGE.url,
      feed !== null && (entriesOf(feed).url ?? FEED.url), robots !== null && ROBOTS.url,
      ...files.pages.map((item) => item.url),
      ...Object.entries({ ...COLLECTIONS, ...entriesOf(files.collection) })
        .map(([name, item]) => isObject(item) && (item.url ?? COLLECTIONS[name]?.url))]),
    links: new Set(),
    authors: new Set(Object.keys(entriesOf(files.author))),
  }

  /* Not checked yet to be what their types say, which linksOf can take */
  const config = entriesOf(files.config) as unknown as IConfig
  const collections = entriesOf(files.collection) as Record<string, IFrontMatter | null>
  const links = linksOf(config, collections, entriesOf(files.link) as Record<string, ILinkEntry | null>, (url) => known.pages.has(url))
  for (const [name, link] of Object.entries(links)) known.links.add(name).add(link.url)

  /* With the properties of its default, if it has one */
  const link: Check = (name, value) => {
    if (value === null && isDefaultLink(name, config, collections)) return []
    const entry = isObject(value) ? links[name] : value
    const found = properties(LINK, 'url')(name, entry, known)
    return isObject(entry) && entry.url && !entry.title && !known.pages.has(entry.url) ? [...found, `${name}: title is missing`] : found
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
  addEntries('data/author.yml', files.author, properties(AUTHOR, 'authorName'))
  addEntries('data/page-collection.yml', files.collection, collection)
  addEntries('data/link.yml', files.link, link)
  addEntries('data/page-series.yml', files.series, properties(SERIES, 'title'))
  for (const { file, data } of files.pages) {
    add(file, properties(PAGE, 'type', 'title')('', data, known))
    if (isObject(data)) add(file, dateOrder(data))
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
