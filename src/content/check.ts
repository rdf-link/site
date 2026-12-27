/* Checks what is written in a site's files before anything is built from it:
   that every property is one of the ontologies, with the kind of value it
   takes, and that the pages and authors it names exist. A property left empty
   is fine, unless it has a minCount. */
import { PAGE as TERMS } from '@rdf-link/vocabulary'
import { CONFIG, configWith, SEARCH_FILTERS } from '../config/mod.ts'
import { DEFAULT_TYPES, PAGE_TYPES, typeName } from '../shape/mod.ts'
import { timestamp } from '../utils/date.ts'
import { listReferences } from '../utils/markdown.ts'
import type { Datatype, ICollectionEntry, IConfig, IDefaultPropertyEntry, IDescribed, ILinkEntry, IPageData, IPropertyEntry, ISiteFiles, ITypeEntry, ValueClass } from '../type/mod.ts'
import { collectionPages, collectionPageUrl, collectionsOf, defaultCollection, MEMBER_TYPES } from './default/collections.ts'
import { packageFiles } from './default/files.ts'
import { isDefaultLink, linksOf } from './default/links.ts'
import { BOOKMARKS_PAGE, DEFAULT_TEMPLATES, HOME_PAGE, NOT_FOUND_PAGE } from './default/pages.ts'
import { SiteError } from './error.ts'

/* What a site has, for the checks of what names it */
interface IKnown {
  pages: Set<unknown>
  /* By name and by address */
  links: Set<unknown>
  authors: Set<unknown>
  /* The addresses of its files, and of those that this package publishes with them */
  files: Set<unknown>
  /* With the series */
  collections: Set<unknown>
  /* Those of them whose members are pages */
  pageCollections: Set<unknown>
  /* The names of the templates that a page can have */
  templates: Set<unknown>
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

const integer = rule('a whole number', Number.isInteger)

const date = rule('a date, such as 2026-12-21 or 2026-12-21T16:30:00Z', isDate)

const linkUrl = matches('an address on this site, such as /feed.xml, a place in the page, such as #body, or a full address, such as https://example.org/', /^(\/(?!\/)([^\s?#]*[^\s?#/])?|#[^\s#]+|https?:\/\/\S+)$/)

const filePath = matches('the address of a file on this site, such as /feed.xml', /^\/([^\s?#/]+\/)*[^\s?#/]+\.[a-z0-9]+$/)

const fileAddress = matches('an address on this site, such as /img/photo.jpg, or a full one, such as https://example.org/photo.jpg', /^(\/(?!\/)|https?:\/\/)\S+$/)

/* One of the site has to be there. Those elsewhere aren't looked for */
const fileUrl: Check = (name, value, known) => {
  const problems = fileAddress(name, value, known)
  if (problems.length > 0) return problems
  const address = String(value).replace(/[?#].*$/, '')
  return !address.startsWith('/') || known.files.has(address) ? [] : [`${name} names ${address}, which is not a file in asset`]
}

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
  /* Of the types that every site has, not those that no collection is of, such as Site */
  const declared = Object.keys(known.types).filter((key) => !Object.hasOwn(DEFAULT_TYPES, key) || isDeclaredPage(known.types[key]))
  const types = [...new Set([...MEMBER_TYPES, ...declared])].sort()
  return rule(`one of ${types.join(', ')}, or the full address of a class, such as https://schema.org/Event`,
    (written) => (typeof written === 'string' && types.includes(written)) || isClassAddress(written))(name, value, known)
}

/* Whether a type is declared to be one of page */
const isDeclaredPage = (declared: unknown) => entriesOf(declared).subClassOf === 'Page'

/* Those that a page can have in its front matter */
const pageTypesOf = ({ types }: IKnown) => [...PAGE_TYPES, ...Object.keys(types).filter((key) => isDeclaredPage(types[key]))].sort()

const pageType: Check = (name, value, known) => oneOf(...pageTypesOf(known))(name, value, known)

const collection = named('a collection, or a series, of this site', (value, { collections }) => collections.has(value))

const pageCollection = named('a collection of pages, or a series, of this site', (value, { pageCollections }) => pageCollections.has(value))

const template = named(`a file in template, or one of ${DEFAULT_TEMPLATES.join(', ')}`, (value, { templates }) => templates.has(value))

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

/* The checks of the values of each datatype, and of each class */
const DATATYPES: Record<Datatype, Check> = {
  Boolean: boolean,
  Date: date,
  File: fileUrl,
  Integer: integer,
  Markdown: text,
  Number: rule('a number', Number.isFinite),
  Text: text,
  Url: linkUrl,
}

const CLASSES: Record<NonNullable<IDefaultPropertyEntry['class']>, Check> = { Author: author, Collection: collection, Link: reference, Page: page }

const VALUES: Record<string, Check> = { ...DATATYPES, ...CLASSES, LangString: text } satisfies Record<NonNullable<IDefaultPropertyEntry['datatype' | 'class']>, Check>

const derived: Check = (name) => [`${name} can't be written, as it is worked out from the site's pages`]

/* A value alone, or several by the tags of their languages */
const byLanguage = (check: Check): Check => (name, value, known) => {
  if (!isObject(value)) return check(name, value, known)
  const texts = Object.entries(value)
  if (texts.length === 0) return [`${name} must have at least 1 value, not 0`]
  return texts.flatMap(([tag, item]) => (/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(tag)
    ? check(`${name}: ${tag}`, item, known)
    : [`${name}: ${tag} must be a language tag, such as en or pt-BR`]))
}

const values = (count: number) => `${count} ${count === 1 ? 'value' : 'values'}`

/* The check of a property, as declared. The declaration may have mistakes of its
   own, which are found with it: any value is fine then */
function valueOf(property: Partial<IDefaultPropertyEntry>): Check {
  if (property.inversePath) return derived
  const { minCount, maxCount } = property
  if (property.uniqueLang) return byLanguage(singleOf(property))
  if (maxCount === 1) return singleOf(property)
  const check = oneOrMore(singleOf(property))
  return (name, value, known) => {
    const count = Array.isArray(value) ? value.length : 1
    if (minCount && count < minCount) return [`${name} must have at least ${values(minCount)}, not ${count}`]
    if (maxCount && count > maxCount) return [`${name} must have at most ${values(maxCount)}, not ${count}`]
    return check(name, value, known)
  }
}

function singleOf({ datatype, class: referred, node, property, ...constraints }: Partial<IDefaultPropertyEntry>): Check {
  const kind = String(referred ?? datatype)
  const value = constrained(constraints, Object.hasOwn(VALUES, kind) ? VALUES[kind]! : () => [])
  /* Made when it is used, as an override of page defaults has page defaults */
  if (node) return (name, item, known) => entryOf(DEFAULT_TYPES[node])(name, item, known)
  if (!property) return value
  return datatype ? either((written) => typeof written === 'string', value, entryOf({ property })) : entryOf({ property })
}

function constrained({ in: allowed, pattern, minInclusive = -Infinity, maxInclusive = Infinity, message }: Partial<IDefaultPropertyEntry>, check: Check): Check {
  if (allowed) return oneOf(...allowed)
  if (!message) return check
  return (name, value, known) => {
    const isFine = check(name, value, known).length === 0
      && (!pattern || new RegExp(pattern).test(String(value)))
      && (typeof value !== 'number' || (value >= minInclusive && value <= maxInclusive))
    return isFine ? [] : [`${name} must be ${message}, not ${show(value)}`]
  }
}

/* The properties that a type declares, by name */
const declaredIn = (declared: unknown) => Object.entries(entriesOf(entriesOf(declared).property))
  .map(([name, property]): [string, Partial<IDefaultPropertyEntry>] => [name, entriesOf(property)])

const checksOf = (declared: unknown): Record<string, Check> =>
  Object.fromEntries(declaredIn(declared).map(([name, property]) => [name, valueOf(property)]))

const requiredIn = (declared: unknown) => declaredIn(declared).filter(([, { minCount }]) => Number(minCount) >= 1).map(([name]) => name)

/* An entry with the properties that its type declares, and those given */
function entryOf(declared: unknown, more: Record<string, Check> = {}, ...required: string[]): Check {
  return properties({ ...checksOf(declared), ...more }, ...required, ...requiredIn(declared))
}

/* The types of page depend on those that the site declares */
export const PAGE: Record<string, Check> = {
  ...checksOf(DEFAULT_TYPES.Page),
  template,
  type: pageType,
  /* HTML is what the address of a page has by default */
  format: (name, value, known) => {
    const problems = valueOf(DEFAULT_TYPES.Page!.property!.format!)(name, value, known)
    return problems.length > 0 || [value].flat().includes('html') ? problems : [`${name} must have html, with any others`]
  },
}

/* The page's own type says whether it needs a collection, and what other
   properties it has. Without one, it is an Article */
const markdownPage: Check = (name, value, known) => {
  const { type: written } = entriesOf(value)
  const declared = Object.hasOwn(known.types, String(written)) ? known.types[String(written)] : undefined
  return entryOf(isDeclaredPage(declared) ? declared : undefined, PAGE, ...requiredIn(DEFAULT_TYPES.Page), ...(written === 'CollectionPage' ? ['collection'] : []))(name, value, known)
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

/* The check of a key that declares a type, or a property, as it is itself declared */
const keyOf = (shape: 'NodeShape' | 'PropertyShape', key: string) => valueOf(DEFAULT_TYPES[shape]!.property![key]!)

/* Those that a site's own types can have, with fewer classes and datatypes */
const PROPERTY = {
  class: oneOf('Page' satisfies ValueClass),
  datatype: oneOf(...Object.keys(DATATYPES)),
  label: keyOf('PropertyShape', 'label'),
  maxCount: keyOf('PropertyShape', 'maxCount'),
  minCount: keyOf('PropertyShape', 'minCount'),
  path: keyOf('PropertyShape', 'path'),
} satisfies Record<keyof IPropertyEntry, Check>

/* With either a datatype or a class, and counts that values can meet */
const ownProperty: Check = (name, value, known) => {
  const found = properties(PROPERTY, 'path')(name, value, known)
  if (!isObject(value)) return found
  if (found.length === 0 && value.maxCount && Number(value.minCount) > Number(value.maxCount)) found.push(`${name}: minCount, ${value.minCount}, is more than maxCount, ${value.maxCount}`)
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
    const { path } = entriesOf(item)
    if (isPage && Object.values<unknown>(TERMS).includes(path)) return [`${name}: ${key}: path is ${path}, which every page has already`]
    return ownProperty(`${name}: ${key}`, item, known)
  })
}

const TYPE = {
  class: keyOf('NodeShape', 'class'),
  property: ownProperties(false),
  subClassOf: oneOf('Page'),
} satisfies Record<keyof ITypeEntry, Check>

const ownType: Check = (name, value, known) =>
  properties({ ...TYPE, property: ownProperties(isDeclaredPage(value)) }, 'class')(name, value, known)

const without = (checks: Record<string, Check>, ...names: string[]) =>
  Object.fromEntries(Object.entries(checks).filter(([name]) => !names.includes(name)))

const SITE_PAGE = without(PAGE, 'type', 'url')

/* Every page is a Page, so an override for that type would be for all of them */
const targetClass: Check = (name, value, known) => (value === 'Page' ? [`${name} can't be Page, as every page is one: set its properties in pageDefaults itself`]
  : oneOf(...pageTypesOf(known).filter((type) => type !== 'Page'))(name, value, known))

/* An override says which pages it is for */
const override: Check = (name, value, known) => {
  const found = properties({ ...without(SITE_PAGE, 'title'), targetClass: oneOrMore(targetClass), targetNode: oneOrMore(page) })(name, value, known)
  const { targetClass: classes, targetNode: nodes } = entriesOf(value)
  return isObject(value) && [classes, nodes].flat().every((target) => target === undefined || target === null)
    ? [...found, `${name}: targetClass is missing, or targetNode`] : found
}

/* The overrides have no order, so two for the same target can't both set a property */
const pageDefaults: Check = (name, value, known) => {
  const found = properties({ ...without(SITE_PAGE, 'title'), override: oneOrMore(override) })(name, value, known)
  const isSet = new Set<string>()
  for (const { targetClass: classes, targetNode: nodes, ...values } of [entriesOf(value).override].flat().map(entriesOf)) {
    for (const target of new Set([classes, nodes].flat().filter((item) => typeof item === 'string'))) {
      for (const key of Object.keys(values)) {
        const set = `${key} for ${target}`
        if (isSet.has(set)) found.push(`${name}: override sets ${set} more than once`)
        isSet.add(set)
      }
    }
  }
  return found
}

/* A crawler can't be in both, whatever the case of its name */
const userAgents: Check = (name, value) => {
  const { allowedUserAgent, disallowedUserAgent } = entriesOf(value)
  const namesIn = (written: unknown) => (Array.isArray(written) ? written : [written]).filter((item) => typeof item === 'string')
  const disallowed = namesIn(disallowedUserAgent).map((item) => item.toLowerCase())
  return namesIn(allowedUserAgent).filter((item) => disallowed.includes(item.toLowerCase()))
    .map((item) => `${name}: ${item} is both an allowedUserAgent and a disallowedUserAgent`)
}

const both = (first: Check, second: Check): Check => (name, value, known) => [...first(name, value, known), ...second(name, value, known)]

/* Its pages lack what is fixed for them, and need nothing */
export const SITE: Record<string, Check> = {
  ...checksOf(DEFAULT_TYPES.Site),
  pageDefaults,
  /* This and robots.txt have one format, which their address says, and aren't HTML for a template to write */
  feed: properties({ ...without(SITE_PAGE, 'format', 'template'), ...checksOf(DEFAULT_TYPES.FeedPage), collection: oneOrMore(pageCollection), url: filePath }),
  /* Names, or what each is called, by name */
  searchFilter: either(isObject, properties(Object.fromEntries(Object.keys(SEARCH_FILTERS).map((name) => [name, text]))), checksOf(DEFAULT_TYPES.Site).searchFilter!),
  robots: both(properties({ ...without(SITE_PAGE, 'format', 'template'), ...checksOf(DEFAULT_TYPES.RobotsPage), url: oneOf(CONFIG.robots.url) }), userAgents),
}

/* The types of page that only config.yml has, such as RobotsPage */
const CONFIG_TYPES = Object.values(DEFAULT_TYPES.Site?.property ?? {}).map(({ node }) => node).filter((node) => node !== undefined && node !== 'Page')

/* Whether every site has a type with that name, declared or not */
const isDefaultType = (name: string) => MEMBER_TYPES.includes(name) || Object.hasOwn(DEFAULT_TYPES, name)

/* That of a file of code, without its extension */
const moduleName = (file: string) => file.replace(/\.\w+$/, '')

/* Throws an error that lists every problem, with the file it is in */
export function checkSite(files: ISiteFiles): void {
  const ownConfig = entriesOf(files.config)
  /* Not checked yet to be what their types say */
  const config = configWith(ownConfig as unknown as IConfig)
  const collections = collectionsOf(entriesOf(files.collection) as Record<string, Partial<ICollectionEntry> | null>)
  const series = Object.keys(entriesOf(files.series))
  const ownTypes = Object.fromEntries(Object.entries(files.types).map(([file, data]) => [typeName(file), data]))
  const types: Record<string, unknown> = { ...ownTypes, ...Object.fromEntries(Object.entries(DEFAULT_TYPES).filter(([name]) => !CONFIG_TYPES.includes(name))) }
  /* Whether its members are the site's own data */
  const isOwn = (value: unknown) => isClassAddress(value) || (Object.hasOwn(ownTypes, String(value)) && !isDeclaredPage(types[String(value)]) && !isDefaultType(String(value)))
  const isPages = (value: unknown) => PAGE_TYPES.includes(String(value)) || (Object.hasOwn(types, String(value)) && isDeclaredPage(types[String(value)]))
  const ownPages = files.pages.map(({ url: address, data }) => ({ ...entriesOf(data), url: address }) as IPageData)
  const shownPages = [...ownPages, ...collectionPages(ownPages, collections)]
  const known: IKnown = {
    pages: new Set([HOME_PAGE.url, NOT_FOUND_PAGE.url, BOOKMARKS_PAGE.url, config.feed?.url, config.robots?.url,
      ...shownPages.map((item) => item.url)]),
    collections: new Set([...Object.keys(collections), ...series]),
    pageCollections: new Set([...Object.entries(collections).filter(([, entry]) => isPages(entry.memberType)).map(([name]) => name), ...series]),
    templates: new Set([...DEFAULT_TEMPLATES, ...Object.keys(files.templates).map(moduleName)]),
    types,
    links: new Set(),
    authors: new Set(Object.keys(entriesOf(files.author))),
    files: new Set([...files.assets, ...packageFiles(config.favicon), config.feed?.url, config.robots?.url]),
  }

  const links = linksOf(config, (name) => collectionPageUrl(shownPages, name), entriesOf(files.link) as Record<string, ILinkEntry | null>, (url) => known.pages.has(url))
  for (const [name, link] of Object.entries(links)) known.links.add(name).add(link.url)

  /* With the properties of its default, if it has one */
  const link: Check = (name, value) => {
    if (value === null && isDefaultLink(name, config)) return []
    const entry = isObject(value) ? links[name] : value
    const found = entryOf(DEFAULT_TYPES.Link)(name, entry, known)
    /* The part of a file that shows, which its RDF has no place for */
    if (isObject(entry) && /#(?!root$)/.test(String(entry.icon))) found.push(`${name}: icon can only show the part of a file with the id root, not ${show(entry.icon)}`)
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

  /* Those with a default can be left out, but not left empty */
  const required = requiredIn(DEFAULT_TYPES.Site).filter((name) => !Object.hasOwn(CONFIG, name) || Object.hasOwn(ownConfig, name))
  add('config.yml', properties(SITE, ...required)('', files.config, known))
  addEntries('data/author.yml', files.author, entryOf(DEFAULT_TYPES.Author))
  addEntries('data/collection.yml', files.collection, collectionEntry)
  addEntries('data/link.yml', files.link, link)
  addEntries('data/page-series.yml', files.series, entryOf(DEFAULT_TYPES.PageSeries))
  for (const [file, data] of Object.entries(files.types)) {
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(file)) add(`type/${file}.yml`, ['its name must have only lowercase letters, digits and hyphens, such as music-event.yml'])
    if (isDefaultType(typeName(file))) add(`type/${file}.yml`, [`${typeName(file)} is already the name of a type that every site has`])
    add(`type/${file}.yml`, ownType('', data, known))
  }
  /* The things of a class are objects of one type */
  const typeOfClass = new Map<unknown, string>()
  for (const [file, type] of Object.entries(files.types)) {
    const { class: address } = entriesOf(type)
    const other = typeOfClass.get(address)
    if (address && other) add(`type/${file}.yml`, [`class is ${address}, which type/${other}.yml has already`])
    if (Object.values<unknown>(TERMS).includes(address)) add(`type/${file}.yml`, [`class is ${address}, which every site has already`])
    typeOfClass.set(address, file)
  }
  /* A template is for a type, by its name, or for the pages that name it, which can be default ones */
  const defaults = entriesOf(ownConfig.pageDefaults)
  const templatesNamed = [...files.pages.map(({ data }) => data), defaults, ...[defaults.override].flat()].map((values) => entriesOf(values).template)
  const addModules = (folder: string, modules: Record<string, unknown>, names: unknown[], missing: (name: string) => string) => {
    for (const [file, value] of Object.entries(modules)) {
      const name = moduleName(file)
      if (!names.includes(name)) add(`${folder}/${file}`, [missing(name)])
      if (typeof value !== 'function') add(`${folder}/${file}`, ['must export a function by default'])
    }
  }
  const typeNames = Object.keys(files.types)
  addModules('template', files.templates, [...typeNames, ...DEFAULT_TEMPLATES, ...templatesNamed], (name) => `its type is missing, in type/${name}.yml, or a page with template: ${name}`)
  addModules('object', files.objects, typeNames, (name) => `its type is missing, in type/${name}.yml`)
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
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-](0\d|1[0-3]):[0-5]\d|[+-]14:00))?$/.test(value)) return false
  const day = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return !Number.isNaN(timestamp(value)) && !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value.slice(0, 10)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function entriesOf(value: unknown): Record<string, unknown> {
  return isObject(value) ? value : {}
}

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
