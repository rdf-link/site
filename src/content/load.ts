/* The site, read from the source folder, with everything the templates use.
   Templates get a site and a page, and look nothing up in files themselves.

   A page has the properties of its front matter, and those it doesn't set from
   the defaults in config.md. A property left empty in the front matter counts
   as set, so it turns its default off. */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { configWith, formatOf } from '../config/mod.ts'
import { DEFAULT_TYPES, typeName } from '../data/mod.ts'
import { checkSite, SiteError } from './check.ts'
import { byDateIssued, timestamp } from '../utils/date.ts'
import { raw } from '../utils/markup.ts'
import { withTextsIn } from '../utils/language.ts'
import { list } from '../utils/list.ts'
import { renderMarkdown } from '../utils/markdown.ts'
import { BOOKMARKS_PAGE, collectionPages, collectionPageUrl, collectionsOf, HOME_PAGE, isDefaultLink, linksOf, listElement } from '../template/mod.ts'
import type { IAuthor, IAuthored, ICollection, ICollectionEntry, IConfig, IEntry, IFrontMatter, ILink, ILinkEntry, IPage, ISeries, ISite, IType, ITypeEntry, ITypeTemplate, IUserAgents, Mode, OneOrMore, TextName } from '../type/mod.ts'

/* The files of data, as written, each entry by its name */
type Entries<Entry> = Record<string, Entry>
type AuthorEntry = Omit<IAuthor, 'id' | 'url' | 'authorBio' | 'authorOf'> & { authorBio?: string | null }
type SeriesEntry = Pick<ISeries, 'title' | 'description'> & { page?: OneOrMore<string> | null }

/* With its texts as written, rather than in its language */
type WrittenPage = Omit<IPage, TextName> & Pick<IFrontMatter, TextName>

/* The files of data that this package has a use for. Any other has the members of
   the collection with its name */
const DATA = ['author', 'collection', 'link', 'page-series']

/* The type of a page that doesn't say */
const DEFAULT_PAGE_TYPE = 'Article'

/* Pages with published: false and, in prod, those with a dateIssued in the
   future are checked like the others, then left out, with what refers to them.
   The 404 page is shown whatever its date */
export async function loadSite(source: string, mode: Mode = 'prod'): Promise<ISite> {
  const { data: ownConfig } = await readMarkdown<IConfig>(source, 'config.md')
  const readData = async <Entry>(name: string): Promise<Entries<Entry>> =>
    parseYaml(`data/${name}.yml`, await readFile(path.join(source, 'data', `${name}.yml`), 'utf8'))
  /* For those that a site can do without */
  const readOptional = <Entry>(name: string) => readData<Entry>(name).catch((error): Entries<Entry> => {
    if (error.code === 'ENOENT') return {}
    throw error
  })
  const [authorData, linkData, seriesData, collectionData, typeData, templates, assets] = await Promise.all([
    readData<AuthorEntry>('author'),
    readData<ILinkEntry | null>('link'),
    readData<SeriesEntry>('page-series'),
    readOptional<Partial<ICollectionEntry> | null>('collection'),
    readTypes(source),
    readTemplates(source),
    readAssets(source),
  ])

  const ownNames = (await readdir(path.join(source, 'data'))).filter((file) => file.endsWith('.yml'))
    .map((file) => path.basename(file, '.yml')).filter((name) => !DATA.includes(name)).sort()
  const ownData = Object.fromEntries(await Promise.all(ownNames.map(async (name): Promise<[string, Entries<IEntry>]> => [name, await readData(name)])))

  const names = (await readdir(path.join(source, 'page'))).filter((name) => name.endsWith('.md')).sort()
  const files = await Promise.all(names.map(async (name) => {
    const { data, body, text } = await readMarkdown<IFrontMatter>(source, `page/${name}`)
    return { file: `page/${name}`, url: data.url ?? `/${path.basename(name, '.md')}`, data, body, text }
  }))

  /* From here on, the data is as its types say */
  checkSite({ config: ownConfig, author: authorData, collection: collectionData, link: linkData, series: seriesData, types: typeData, own: ownData, templates, assets, pages: files })

  const config = configWith(ownConfig)

  const withDefaults = (page: WrittenPage): IPage => {
    const defaults = list(config.defaults).filter(({ pageType }) => !pageType || pageType === page.type)
    const values: IFrontMatter = {}
    for (const { pageType, ...properties } of defaults) Object.assign(values, properties)
    const shown = { ...values, ...page }
    const { title, description, imageDescription } = shown
    return { ...withTextsIn(shown, shown.language), texts: { title, description, imageDescription } }
  }

  /* Their Markdown is rendered last, as it can show collections of the site */
  const bodies = new Map(files.map(({ url, data, body, text }) => [{ ...withDefaults({ ...data, type: data.type ?? DEFAULT_PAGE_TYPE, url }), source: text }, body]))
  /* Checked to have a title and a memberType */
  const collectionEntries = collectionsOf(collectionData) as Entries<ICollectionEntry>
  const pages = [...collectionPages([...bodies.keys()], collectionEntries).map(withDefaults), ...bodies.keys()]
  const pagesWithoutFeed = [...pages]

  /* Unless the site has its own, even one left out */
  if (!pages.some(({ url }) => url === HOME_PAGE.url)) pages.push(withDefaults({ ...HOME_PAGE, title: config.title }))

  const feed = config.feed ? withDefaults({ ...config.feed, type: 'FeedPage', format: 'xml' }) : undefined
  const robots = config.robots ? withDefaults({ ...config.robots, type: 'RobotsPage', format: 'txt' }) as IPage & IUserAgents : undefined
  pages.push(...[feed, robots].filter((page) => page !== undefined))

  /* The address of the page that shows a collection or a series, or of the place
   of one of its members in it. Undefined without that page, which the feed is
   not */
  const urlOf = (name: string, id?: string) => {
    const url = collectionPageUrl(pagesWithoutFeed.filter((page) => byUrl.get(page.url) === page), name)
    return url && (id ? `${url}#${id}` : url)
  }

  pages.push(withDefaults(BOOKMARKS_PAGE))

  const notFoundPage = withDefaults(config.notFoundPage)
  pages.push(notFoundPage)

  const byUrl = new Map<string, IPage>()
  for (const page of pages) {
    const other = byUrl.get(page.url)
    if (other) throw new SiteError(`Two pages have the address ${page.url}: ${other.title} and ${page.title}`)
    byUrl.set(page.url, page)
  }

  const isLater = (page: IPage) => page !== notFoundPage && !!page.dateIssued && timestamp(page.dateIssued) > Date.now()
  const unpublished = pages.filter((page) => page.published === false || (mode === 'prod' && isLater(page)))
  for (const { url } of unpublished) byUrl.delete(url)
  const published = [...byUrl.values()]

  /* Without those that serve another purpose, which can have a default author */
  const authored = published.filter((page) => page !== feed && page !== robots && page !== notFoundPage && page.url !== BOOKMARKS_PAGE.url)
    .sort(byDateIssued)
  const authorOf = (id: string): IAuthored[] => authored.flatMap((page) => [
    ...(list(page.author).includes(id) ? [{ page }] : []),
    ...list(page.contribution).filter(({ author }) => author === id).map((contribution) => ({ page, contribution })),
  ])
  const authors = Object.entries(authorData).map(([id, { authorBio, ...author }]): IAuthor => ({
    ...author,
    id,
    url: urlOf('author', id),
    authorOf: authorOf(id),
    ...(authorBio && { authorBio: raw(renderMarkdown(authorBio)) }),
  }))
  const isUnpublished = (address: string) => unpublished.some(({ url }) => url === address)
  const links = Object.fromEntries(Object.entries(linksOf(config, (name) => collectionPageUrl(pagesWithoutFeed, name), linkData, (url) => byUrl.has(url)))
    .filter(([, { url }]) => !isUnpublished(url))
    .map(([name, link]): [string, ILink] => [name, { ...link, title: link.title ?? byUrl.get(link.url)?.title ?? link.url }]))
  const series = readSeries(seriesData, byUrl, (id) => urlOf(id) ?? urlOf('page-series', id))
  /* Of the defaults, only those of page are shown with their declaration */
  const types = new Map<string, IType>(Object.entries(DEFAULT_TYPES).filter(([, { subClassOf }]) => subClassOf) as [string, IType][])
  /* The site's own, which can't have the same names */
  for (const [name, type] of Object.entries(typeData)) {
    const template = Object.entries(templates).find(([file]) => path.parse(file).name === name)?.[1]
    /* Checked to be a function */
    types.set(typeName(name), { ...type, ...(template !== undefined && { template: template as ITypeTemplate }) })
  }
  const collections = new Map<string, ICollection | ISeries>([
    ...Object.entries(collectionEntries).map(([id, entry]): [string, ICollection] =>
      [id, { ...entry, id, url: urlOf(id), ...(ownData[id] && { entries: Object.values(ownData[id]), ...(types.has(entry.memberType) && { type: types.get(entry.memberType)! }) }) }]),
    ...series.map((item): [string, ISeries] => [item.id, item]),
  ])

  const { title, description, imageDescription } = config
  const textsIn = (language: string | null | undefined) => withTextsIn({ title, description, imageDescription }, language)

  const site: ISite = {
    ...config,
    ...textsIn(byUrl.get(HOME_PAGE.url)?.language),
    texts: { title, description, imageDescription },
    textsIn,
    pages: published,
    unpublished,
    feed: published.find((page) => page === feed),
    notFoundPage,
    robots: robots && published.includes(robots) ? robots : undefined,
    articles: published.filter(({ type }) => type === 'Article')
      .sort(byDateIssued),
    authors,
    series,
    assets: assets.map((url) => ({ url, format: formatOf(url) })),
    links,
    ownLinks: Object.entries(links).filter(([name]) => linkData[name] && !isDefaultLink(name, config)).map(([, link]) => link),

    page: (url) => byUrl.get(url),
    collections: [...collections.values()],
    collection: (name) => collections.get(name),
    type: (name) => types.get(name),
    findAuthor: (id) => authors.find((author) => author.id === id),

    seriesOf(page) {
      return series.filter(({ pages }) => pages.includes(page))
        .map((found) => ({ ...found, position: found.pages.indexOf(page) + 1 }))
    },

    reference(name) {
      const page = byUrl.get(name)
      return links[name] ?? Object.values(links).find(({ url }) => url === name) ?? (page && { title: page.title ?? page.url, url: page.url })
    },
  }

  for (const [page, body] of bodies) page.content = raw(renderMarkdown(body, (reference) => String(listElement(site, page, reference) ?? '')))
  return site
}

/* The names of what is in a folder that a site can do without */
const readFolder = async (folder: string): Promise<string[]> => (await readdir(folder).catch((error) => {
  if (error.code === 'ENOENT') return []
  throw error
})).sort()

/* The addresses of the site's own files, in its asset folder, which are published as
   they are */
async function readAssets(source: string): Promise<string[]> {
  const folder = path.join(source, 'asset')
  const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  return entries.filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
    .map((entry) => encodeURI(`/${path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')}`)).sort()
}

/* The site's own types, by file, without its extension */
async function readTypes(source: string): Promise<Entries<ITypeEntry>> {
  const files = (await readFolder(path.join(source, 'type'))).filter((name) => name.endsWith('.yml'))
  return Object.fromEntries(await Promise.all(files.map(async (file): Promise<[string, ITypeEntry]> =>
    [path.basename(file, '.yml'), parseYaml(`type/${file}`, await readFile(path.join(source, 'type', file), 'utf8'))])))
}

/* What each of the site's templates, for its own types, exports by default. Any
   in a folder are for those to import */
async function readTemplates(source: string): Promise<Record<string, unknown>> {
  const folder = path.join(source, 'template')
  const files = (await readFolder(folder)).filter((name) => /\.[jt]s$/.test(name))
  return Object.fromEntries(await Promise.all(files.map(async (file): Promise<[string, unknown]> => {
    try {
      return [file, (await import(pathToFileURL(path.resolve(folder, file)).href)).default]
    } catch (error) {
      throw new SiteError(`template/${file}: ${error instanceof Error ? error.message : error}`, { cause: error })
    }
  })))
}

/* Every series, with its published pages rather than their addresses. A page can
   be in several series, but only once in each */
function readSeries(data: Entries<SeriesEntry>, byUrl: Map<string, IPage>, urlOf: (id: string) => string | undefined): ISeries[] {
  return Object.entries(data).map(([id, { page: urls, ...series }]) => {
    const seen = new Set<string>()
    const pages = list(urls).map((url) => {
      if (seen.has(url)) throw new SiteError(`data/page-series.yml: ${id} lists ${url} more than once`)
      seen.add(url)
      /* Checked to be there, unless it is left out */
      return byUrl.get(url)
    }).filter((page) => page !== undefined)
    return { ...series, id, url: urlOf(id), pages }
  })
}

/* A Markdown file's front matter, as data, the Markdown that follows, and the whole text */
async function readMarkdown<Data>(source: string, file: string): Promise<{ data: Data, body: string, text: string }> {
  const text = await readFile(path.join(source, file), 'utf8')
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!match?.[1]) throw new SiteError(`${file} has no front matter`)
  return { data: parseYaml(file, match[1]), body: text.slice(match[0].length), text }
}

/* Not checked yet to be what its type says: see checkSite */
function parseYaml<Data>(file: string, text: string): Data {
  try {
    return parse(text) ?? {}
  } catch (error) {
    throw new SiteError(`${file}: ${error instanceof Error ? error.message : error}`, { cause: error })
  }
}
