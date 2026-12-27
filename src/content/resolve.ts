/* From the files of a site, already checked, to all that it says, still as plain data: its pages
   with their defaults, those that every site has, and its links and collections with
   theirs, without the pages that are left out, and what refers to them.

   A page has the properties of its front matter, and those it doesn't set from
   pageDefaults in config.yml: see page-defaults.ts. A property left empty in the front
   matter counts as set, so it turns its default off. */
import path from 'node:path'
import { configWith } from '../config/mod.ts'
import { typeName } from '../shape/mod.ts'
import { timestamp } from '../utils/date.ts'
import { writtenIn } from '../utils/language.ts'
import { list } from '../utils/list.ts'
import type { IAuthorEntry, ICollectionEntry, IConfig, IEntry, IFrontMatter, ILinkData, ILinkEntry, IObjectExtension, IPageData, ISeriesEntry, ISiteData, ISiteFiles, IType, ITypeEntry, ITypeTemplate, Mode } from '../type/mod.ts'
import { collectionPages, collectionPageUrl, collectionsOf } from './default/collections.ts'
import { SHAPES } from './default/files.ts'
import { isDefaultLink, linksOf } from './default/links.ts'
import { BOOKMARKS_PAGE, HOME_PAGE, NOT_FOUND_PAGE } from './default/pages.ts'
import { SiteError } from './error.ts'
import { hasFormat, pageFileUrl } from './format.ts'
import { defaultPageWith, withDefaults } from './page-defaults.ts'

/* The type of a page that doesn't say */
const DEFAULT_PAGE_TYPE = 'Article'

/* No list has a page for what isn't there, even one of the site's own */
const UNLISTED = { inFeed: false, inSearch: false, inSitemap: false }

/* Pages with published: false and, in prod, those with a dateIssued in the
   future are left out */
export function resolveSite(files: ISiteFiles, mode: Mode): ISiteData {
  const config = configWith(files.config as IConfig)

  const own = (page: IPageData) => withDefaults(page, config.pageDefaults)
  const ofEverySite = (page: IPageData) => defaultPageWith(page, config.pageDefaults)

  const written = files.pages.map(({ url, data, body, text }) => {
    const frontMatter = data as IFrontMatter
    return own({ ...frontMatter, type: frontMatter.type ?? DEFAULT_PAGE_TYPE, url: String(url), body, source: text })
  })
  /* Checked to have a title and a memberType */
  const collections = collectionsOf(files.collection as Record<string, Partial<ICollectionEntry> | null>) as Record<string, ICollectionEntry>
  const pages = [...collectionPages(written, collections).map(ofEverySite), ...written]
  /* Unless the site has its own, even one left out */
  for (const page of [{ ...HOME_PAGE, ...(config.title && { title: config.title }) }, NOT_FOUND_PAGE]) {
    if (!pages.some(({ url }) => url === page.url)) pages.push(ofEverySite(page))
  }
  if (config.feed) pages.push(own({ ...config.feed, type: 'FeedPage', format: 'xml', template: null }))
  if (config.robots) pages.push(own({ ...config.robots, type: 'RobotsPage', format: 'txt', template: null }))
  pages.push(ofEverySite(BOOKMARKS_PAGE))

  const byUrl = new Map<string, IPageData>()
  for (const one of pages) {
    const page = one.url === NOT_FOUND_PAGE.url ? { ...one, ...UNLISTED } : one
    const title = writtenIn(page.title ?? '', page.language)
    const other = byUrl.get(page.url)
    if (other) throw new SiteError(`Two pages have the address ${page.url}: ${writtenIn(other.title ?? '', other.language)} and ${title}`)
    if (hasFormat(page, 'ttl') && pageFileUrl(page, 'ttl') === SHAPES) throw new SiteError(`${title} can't have the address ${page.url} with Turtle, as ${SHAPES} has the shapes of the site`)
    byUrl.set(page.url, page)
  }

  const isLater = (page: IPageData) => !!page.dateIssued && timestamp(page.dateIssued) > Date.now()
  const unpublished = [...byUrl.values()].filter((page) => page.published === false || (mode === 'prod' && isLater(page)))
  for (const { url } of unpublished) byUrl.delete(url)

  const linkData = files.link as Record<string, ILinkEntry | null>
  /* The title of a page is in its own language */
  const titleOf = ({ title, language }: IPageData) => title && { [language || 'und']: writtenIn(title, language) }
  const links = Object.entries(linksOf(config, (name) => collectionPageUrl(pages, name), linkData, (url) => byUrl.has(url)))
    .filter(([, { url }]) => !unpublished.some((page) => page.url === url))
    .map(([name, link]): [string, ILinkData] => {
      const page = byUrl.get(link.url)
      return [name, { ...link, title: link.title ?? (page && titleOf(page)) ?? link.url, isOwn: !!linkData[name] && !isDefaultLink(name, config) }]
    })

  const series = Object.entries(files.series as Record<string, ISeriesEntry>).map(([id, entry]): [string, ISeriesEntry] => {
    const urls = list(entry.page)
    const twice = urls.find((url, index) => urls.indexOf(url) !== index)
    if (twice) throw new SiteError(`data/page-series.yml: ${id} lists ${twice} more than once`)
    /* Checked to be there, unless it is left out */
    return [id, { ...entry, page: urls.filter((url) => byUrl.has(url)) }]
  })

  /* Checked to be functions, by the names of their files */
  const functionsOf = <Kind>(modules: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(modules).map(([file, value]) => [path.parse(file).name, value as Kind]))
  const templates = functionsOf<ITypeTemplate>(files.templates)
  const objects = functionsOf<IObjectExtension>(files.objects)
  const types = Object.entries(files.types as Record<string, ITypeEntry>).map(([name, type]): [string, IType] => [typeName(name), {
    ...type,
    ...(templates[name] && { template: templates[name] }),
    ...(objects[name] && { object: objects[name] }),
  }])

  return {
    config,
    pages: [...byUrl.values()],
    unpublished,
    authors: files.author as Record<string, IAuthorEntry>,
    collections,
    links: Object.fromEntries(links),
    series: Object.fromEntries(series),
    entries: files.own as Record<string, Record<string, IEntry>>,
    types: Object.fromEntries(types),
    templates,
    assets: files.assets,
  }
}
