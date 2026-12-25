/* The site, read from the source folder, with everything the templates use.
   Templates get a site and a page, and look nothing up in files themselves.

   A page has the properties of its front matter, and those it doesn't set from
   the defaults in config.md. A property left empty in the front matter counts
   as set, so it turns its default off. */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { parse } from 'yaml'
import { checkSite, SiteError } from './check.ts'
import { timestamp } from '../utils/date.ts'
import { raw } from '../utils/markup.ts'
import { list } from '../utils/list.ts'
import { renderMarkdown } from '../utils/markdown.ts'
import { BOOKMARKS_PAGE, COLLECTIONS, FEED, linksOf, NOT_FOUND_PAGE, ROBOTS } from '../template/mod.ts'
import type { IAuthor, IConfig, IFrontMatter, ILink, ILinkEntry, IPage, ISeries, ISite, Mode, OneOrMore } from '../type/mod.ts'

/* The files of data, as written, each entry by its name */
type Entries<Entry> = Record<string, Entry>
type AuthorEntry = Omit<IAuthor, 'id' | 'url' | 'authorBio'> & { authorBio?: string | null }
type SeriesEntry = Pick<ISeries, 'title' | 'description'> & { page?: OneOrMore<string> | null }

/* Pages with published: false and, in prod, those with a dateIssued in the
   future are checked like the others, then left out, with what refers to them.
   The 404 page is shown whatever its date */
export async function loadSite(source: string, mode: Mode = 'prod'): Promise<ISite> {
  const { data: config } = await readMarkdown<IConfig>(source, 'config.md')
  const readData = async <Entry>(name: string): Promise<Entries<Entry>> =>
    parseYaml(`data/${name}.yml`, await readFile(path.join(source, 'data', `${name}.yml`), 'utf8'))
  const [authorData, collectionData, linkData, seriesData] = await Promise.all([
    readData<AuthorEntry>('author'),
    readData<IFrontMatter | null>('page-collection'),
    readData<ILinkEntry | null>('link'),
    readData<SeriesEntry>('page-series'),
  ])

  const names = (await readdir(path.join(source, 'page'))).filter((name) => name.endsWith('.md')).sort()
  const files = await Promise.all(names.map(async (name) => {
    const { data, body } = await readMarkdown<IFrontMatter & { type: string }>(source, `page/${name}`)
    return { file: `page/${name}`, url: data.url ?? `/${path.basename(name, '.md')}`, data, body }
  }))

  /* From here on, the data is as its types say */
  checkSite({ config, author: authorData, collection: collectionData, link: linkData, series: seriesData, pages: files })

  const withDefaults = (page: IPage): IPage => {
    const defaults = (config.defaults ?? []).filter(({ pageType }) => !pageType || pageType === page.type)
    const values: IFrontMatter = {}
    for (const { pageType, ...properties } of defaults) Object.assign(values, properties)
    return { ...values, ...page }
  }

  /* A page that every site has, with what the site changes in it */
  const sitePage = (page: IPage, changes?: IFrontMatter | null) =>
    withDefaults({ ...page, ...changes, type: changes?.type ?? page.type, url: changes?.url ?? page.url })

  /* Those that every site has, unless left empty, then the site's own, which are
     checked to have a url */
  const pages = Object.entries({ ...COLLECTIONS, ...collectionData }).flatMap(([name, entry]) => {
    if (!entry) return []
    const page = COLLECTIONS[name] ?? { type: 'Collection', url: entry.url! }
    return [sitePage(page, { ...entry, memberType: entry.memberType ?? page.memberType ?? null })]
  })
  for (const { url, data, body } of files) {
    pages.push({ ...withDefaults({ ...data, url }), content: raw(renderMarkdown(body)) })
  }

  const feed = config.feed === null ? undefined : sitePage(FEED, config.feed)
  const robots = config.robots === null ? undefined : sitePage(ROBOTS, config.robots)
  pages.push(...[feed, robots].filter((page) => page !== undefined))

  /* The address of the page that lists every member of a class, or of the
     place of one of them in it. Undefined on a site without that page, which
     the feed is not */
  const collectionUrl = (memberType: IFrontMatter['memberType'], id?: string) => {
    const url = [...byUrl.values()].find((page) => page !== feed && page.type === 'Collection' && page.memberType === memberType)?.url
    return url && (id ? `${url}#${id}` : url)
  }

  pages.push(withDefaults(BOOKMARKS_PAGE))

  const notFoundPage = sitePage(NOT_FOUND_PAGE, config.notFoundPage)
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

  const authors = Object.entries(authorData).map(([id, { authorBio, ...author }]): IAuthor => ({
    ...author,
    id,
    url: collectionUrl('Author', id),
    ...(authorBio && { authorBio: raw(renderMarkdown(authorBio)) }),
  }))
  const isUnpublished = (address: string) => unpublished.some(({ url }) => url === address)
  const links = Object.fromEntries(Object.entries(linksOf(config, collectionData, linkData, (url) => byUrl.has(url)))
    .filter(([, { url }]) => !isUnpublished(url))
    .map(([name, link]): [string, ILink] => [name, { ...link, title: link.title ?? byUrl.get(link.url)?.title ?? link.url }]))
  const series = readSeries(seriesData, byUrl, (id) => collectionUrl('PageSeries', id))

  return {
    ...config,
    pages: published,
    unpublished,
    feed: published.find((page) => page === feed),
    notFoundPage,
    robots: published.find((page) => page === robots),
    articles: published.filter(({ type }) => type === 'Article')
      .sort((a, b) => (b.dateIssued ? timestamp(b.dateIssued) : -Infinity) - (a.dateIssued ? timestamp(a.dateIssued) : -Infinity) || 0),
    authors,
    series,
    links,

    page: (url) => byUrl.get(url),
    collectionUrl: (memberType) => collectionUrl(memberType),
    findAuthor: (id) => authors.find((author) => author.id === id),

    seriesOf(page) {
      const found = series.find((candidate) => candidate.pages.includes(page))
      return found && { ...found, position: found.pages.indexOf(page) + 1 }
    },

    reference(name) {
      const page = byUrl.get(name)
      return links[name] ?? Object.values(links).find(({ url }) => url === name) ?? (page && { title: page.title ?? page.url, url: page.url })
    },
  }
}

/* Every series, with its published pages rather than their addresses. A page is in one
   series at most */
function readSeries(data: Entries<SeriesEntry>, byUrl: Map<string, IPage>, urlOf: (id: string) => string | undefined): ISeries[] {
  const seen = new Set<string>()
  return Object.entries(data).map(([id, { page: urls, ...series }]) => {
    const pages = list(urls).map((url) => {
      if (seen.has(url)) throw new SiteError(`data/page-series.yml: ${id} lists ${url}, which is already in a series`)
      seen.add(url)
      /* Checked to be there, unless it is left out */
      return byUrl.get(url)
    }).filter((page) => page !== undefined)
    return { ...series, id, url: urlOf(id), pages }
  })
}

/* A Markdown file's front matter, as data, and the Markdown that follows */
async function readMarkdown<Data>(source: string, file: string): Promise<{ data: Data, body: string }> {
  const text = await readFile(path.join(source, file), 'utf8')
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!match?.[1]) throw new SiteError(`${file} has no front matter`)
  return { data: parseYaml(file, match[1]), body: text.slice(match[0].length) }
}

/* Not checked yet to be what its type says: see checkSite */
function parseYaml<Data>(file: string, text: string): Data {
  try {
    return parse(text) ?? {}
  } catch (error) {
    throw new SiteError(`${file}: ${error instanceof Error ? error.message : error}`, { cause: error })
  }
}
