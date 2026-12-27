/* Checks what is written in a site's files before anything is built from it: that every
   property is one that its shape has, with the kind of value it takes, and that the pages and
   authors it names exist. A property left empty is fine, unless it has to be there. */
import { PAGE } from '@rdf-link/vocabulary'
import {
  Author, Collection, CollectionPage, DEFAULT_TEMPLATES, Entry, isClassAddress, Link, MEMBER_KINDS, OwnType, Page, PAGE_TYPES, PageSeries, show, Site,
  TYPE_NAMES, TypeDeclaration, type Check, type IKnown,
} from '../shape/mod.ts'
import { SiteError } from '../utils/error.ts'
import { listReferences } from '../utils/markdown.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { list } from '../utils/list.ts'
import { typeName } from '../utils/words.ts'
import { CONFIG, configWith } from './config.ts'
import type { ICollectionEntry, IConfig, ILinkEntry, IPageData, ISiteFiles } from './data.ts'
import { collectionPages, collectionPageUrl, collectionsOf, defaultCollection } from './default/collections.ts'
import { packageFiles } from './default/files.ts'
import { isDefaultLink, linksOf } from './default/links.ts'
import { BOOKMARKS_PAGE, HOME_PAGE, NOT_FOUND_PAGE } from './default/pages.ts'

/* What the site has, with the defaults. Nothing is checked yet to be what its type says */
function contentsOf(files: ISiteFiles) {
  const config = configWith(entriesOf(files.config) as unknown as IConfig)
  const collections = collectionsOf(entriesOf(files.collection) as Record<string, Partial<ICollectionEntry> | null>)
  const series = Object.keys(entriesOf(files.series))
  /* Those with the name of another are found below */
  const types = new Map(Object.entries(files.types).map(([file, data]) => new OwnType(file, data)).filter(({ name }) => !TYPE_NAMES.has(name)).map((type) => [type.name, type]))
  const ownPageTypes = [...types.values()].filter(({ isPage }) => isPage).map(({ name }) => name)
  const pageTypes = [...PAGE_TYPES, ...ownPageTypes].sort()

  const written = files.pages.map(({ url, data }) => ({ ...entriesOf(data), url }) as IPageData)
  const pages = [...written, ...collectionPages(written, collections)]
  const addresses = new Set<unknown>([HOME_PAGE.url, NOT_FOUND_PAGE.url, BOOKMARKS_PAGE.url, config.feed?.url, config.robots?.url, ...pages.map(({ url }) => url)])
  const links = linksOf(config, (name) => collectionPageUrl(pages, name), entriesOf(files.link) as Record<string, ILinkEntry | null>, (url) => addresses.has(url))

  const known: IKnown = {
    pages: addresses,
    links: new Set(Object.entries(links).flatMap(([name, { url }]) => [name, url])),
    authors: new Set(Object.keys(entriesOf(files.author))),
    files: new Set([...files.assets, ...packageFiles(config.favicon), config.feed?.url, config.robots?.url]),
    collections: new Set([...Object.keys(collections), ...series]),
    pageCollections: new Set([...Object.keys(collections).filter((name) => pageTypes.includes(String(collections[name]!.memberType))), ...series]),
    templates: new Set([...DEFAULT_TEMPLATES, ...Object.keys(files.templates).map(moduleName)]),
    pageTypes,
    memberTypes: [...MEMBER_KINDS.map(({ type }) => type), ...types.keys()].sort(),
  }
  return { config, collections, series, types, links, known }
}

/* That of a file of code, without its extension */
const moduleName = (file: string) => file.replace(/\.\w+$/, '')

/* Throws an error that lists every problem, with the file it is in */
export function checkSite(files: ISiteFiles): void {
  const { config, collections, series, types, links, known } = contentsOf(files)
  const problems: string[] = []
  const add = (file: string, found: string[]) => problems.push(...found.map((problem) => `${file}: ${problem}`))
  const addEntries = (file: string, data: unknown, check: Check) => {
    if (!isObject(data)) {
      add(file, [`must have entries by name, not be ${show(data)}`])
      return
    }
    for (const [name, entry] of Object.entries(data)) {
      if (!/^[a-z0-9-]+$/.test(name)) add(file, [`${name} must be a name of lowercase letters, digits and hyphens`])
      add(file, check(name, entry, known))
    }
  }
  /* Whether the members of a collection are the site's own data */
  const isOwnData = (memberType: unknown) => isClassAddress(memberType) || types.get(String(memberType))?.isPage === false
  const checkOf = (shape: { check: Check }): Check => (name, value) => shape.check(name, value, known)

  /* The title has a default, so it can be left out, but not left empty */
  add('config.yml', Site.check('', isObject(files.config) ? { title: CONFIG.title, ...files.config } : files.config, known))
  addEntries('data/author.yml', files.author, checkOf(Author))

  /* With the properties of its default, if it has one, which can be left empty */
  addEntries('data/collection.yml', files.collection, (name, value) => {
    const defaults = defaultCollection(name)
    if (value === null && defaults) return []
    const entry = isObject(value) ? collections[name]! : value
    const found = Collection.check(name, entry, known)
    if (!isObject(entry) || found.length > 0) return found
    if (defaults && entry.memberType !== defaults.memberType) return [`${name}: memberType must be ${defaults.memberType}, not ${show(entry.memberType)}`]
    return isOwnData(entry.memberType) && !Object.hasOwn(files.own, name) ? [`${name}: its members are missing, in data/${name}.yml`] : []
  })
  addEntries('data/link.yml', files.link, (name, value) =>
    (value === null && isDefaultLink(name, config) ? [] : Link.check(name, isObject(value) ? links[name] : value, known)))
  addEntries('data/page-series.yml', files.series, checkOf(PageSeries))

  /* The things of a class are objects of one type */
  const typeOfClass = new Map<unknown, string>()
  for (const [file, data] of Object.entries(files.types)) {
    const name = typeName(file)
    const { class: address } = entriesOf(data)
    const other = typeOfClass.get(address)
    add(`type/${file}.yml`, [
      ...(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(file) ? [] : ['its name must have only lowercase letters, digits and hyphens, such as music-event.yml']),
      ...(TYPE_NAMES.has(name) ? [`${name} is already the name of a type that every site has`] : []),
      ...TypeDeclaration.check('', data, known),
      ...(address && other ? [`class is ${address}, which type/${other}.yml has already`] : []),
      ...(Object.values<unknown>(PAGE).includes(address) ? [`class is ${address}, which every site has already`] : []),
    ])
    typeOfClass.set(address, file)
  }

  /* A template is for a type, by its name, or for the pages that name it, which can be default ones */
  const typeFiles = Object.keys(files.types)
  const defaults = entriesOf(config.pageDefaults)
  const templatesNamed = [...files.pages.map(({ data }) => data), defaults, ...list(defaults.override)].map((values) => entriesOf(values).template)
  const addModules = (folder: string, modules: Record<string, unknown>, names: unknown[], missing: (name: string) => string) => {
    for (const [file, value] of Object.entries(modules)) {
      const name = moduleName(file)
      if (!names.includes(name)) add(`${folder}/${file}`, [missing(name)])
      if (typeof value !== 'function') add(`${folder}/${file}`, ['must export a function by default'])
    }
  }
  addModules('template', files.templates, [...typeFiles, ...DEFAULT_TEMPLATES, ...templatesNamed], (name) => `its type is missing, in type/${name}.yml, or a page with template: ${name}`)
  addModules('object', files.objects, typeFiles, (name) => `its type is missing, in type/${name}.yml`)

  add('data/page-series.yml', series.filter((name) => Object.hasOwn(collections, name)).map((name) => `${name} is already the name of a collection`))

  for (const [name, data] of Object.entries(files.own)) {
    const memberType = collections[name]?.memberType
    if (isOwnData(memberType)) addEntries(`data/${name}.yml`, data, checkOf(types.get(String(memberType))?.shape ?? Entry))
    else add(`data/${name}.yml`, [`data/collection.yml has no collection ${name} with a type of the site's own, or the address of a class, as its memberType`])
  }

  for (const { file, data, body } of files.pages) {
    const type = String(entriesOf(data).type)
    const own = types.get(type)
    add(file, (own?.isPage ? own.shape : type === 'CollectionPage' ? CollectionPage : Page).check('', data, known))
    for (const { written, reference: { name }, wrong } of listReferences(body)) {
      if (!known.collections.has(name)) add(file, [`{{ list ${written} }} names ${name}, which is not a collection, or a series, of this site`])
      add(file, wrong.map((option) => `{{ list ${written} }} has ${option}, which is not an option, such as limit=5`))
    }
  }

  if (problems.length > 0) {
    throw new SiteError(`The site has ${problems.length === 1 ? 'a problem' : `${problems.length} problems`}:\n${problems.map((problem) => `- ${problem}`).join('\n')}`)
  }
}
