/* Writes all that a site says as RDF, in the terms of the ontologies.

   Each page has a graph of its own, which its Turtle is: the page itself, with its files, then
   what has its address there, such as the authors on the page that lists them. That of the
   homepage has the site too, with its files, its links, and the feed and robots.txt, which
   have no Turtle of their own. They are written apart as an object replaces what
   others say of the same thing, and read together, as things refer to each other. */
import { FeedPage, Link as LinkObject, Page as PageObject, PageSeries as PageSeriesObject, RobotsPage, type Page } from '@rdf-link/object/page'
import { DC, FILE, PAGE, SHACL } from '@rdf-link/vocabulary'
import { Store } from 'n3'
import { BOOKMARKS_PAGE, filesOf, formatsOf, hasFormat, isFixed, NOT_FOUND_PAGE, pageFileUrl, SHAPES_FILE, type IPageData, type ISiteData } from '../read/mod.ts'
import { Author, Collection, Entry, Format, FORMATS, Link, PageSeries, pageShape, Site } from '../shape/mod.ts'
import { list } from '../utils/list.ts'
import { addresses } from './address.ts'
import { Writer, type IContext } from './writer.ts'

export interface IDescription {
  /* All that the site says */
  data: Store
  /* What each page says, by its url */
  graphs: Map<string, Store>
}

/* Text with a language has to say which, and und is for one that isn't known */
const languageOf = (page: { language?: string | null | undefined } | null | undefined) => page?.language || 'und'

export function describeSite(site: ISiteData): IDescription {
  const pages = new Map(site.pages.map((page) => [page.url, page]))
  const graphs = new Map(['/', ...pages.keys()].map((url) => [url, new Store()]))
  const context: IContext = { site, at: addresses(site), pages, usedLinks: new Set(ownLinks(site)) }
  const { at, usedLinks } = context

  /* What writes to the graph of the page where something has its place */
  const writerAt = (address: string) => {
    const url = address.replace(/#.*$/, '').slice(at.base.length)
    return new Writer(graphs.get(url)!, languageOf(pages.get(url) ?? site.config.pageDefaults), context)
  }
  const home = writerAt(at.website)
  /* In the language of the page itself, wherever it is written */
  for (const page of site.pages) describePage(new Writer(graphs.get(isFixed(page) ? '/' : page.url)!, languageOf(page), context), page, context)
  for (const name of Object.keys(site.collections)) describeCollection(writerAt(at.collection(name)), name, context)
  for (const [name, series] of Object.entries(site.series)) writerAt(at.collection(name)).describe(PageSeries, at.collection(name), series)
  for (const [name, author] of Object.entries(site.authors)) writerAt(at.author(name)).describe(Author, at.author(name), author)
  describeWebsite(home, context)
  for (const name of usedLinks) home.describe(Link, at.link(name), site.links[name]!)

  /* The formats are the same for every site, so no page says them */
  const data = new Store()
  const formats = new Writer(data, 'und', context)
  for (const [name, format] of Object.entries(FORMATS)) formats.describe(Format, FILE[name as 'Html'], format)
  for (const graph of graphs.values()) data.addQuads([...graph])
  return { data, graphs }
}

const ownLinks = ({ links }: ISiteData) => Object.keys(links).filter((name) => links[name]!.isOwn)

function describePage(writer: Writer, page: IPageData, { at, site }: IContext): void {
  const address = at.of(page.url)
  const own = site.types[page.type]
  const files = filesOf(page)
  const described: Page = writer.describe(own?.shape ?? pageShape(page.type), address, page, own ? [own.class, PAGE.Page] : [writer.typeClass(page.type)])
  for (const extension of formatsOf(page)) described.formats.add(writer.format(extension))
  for (const url of files) {
    writer.describedFile(url)
    if (!isFixed(page)) writer.add(address, DC.hasFormat, at.of(url))
  }
  if (hasFormat(page, 'md')) described.content = writer.file(pageFileUrl(page, 'md'))
  if (hasFormat(page, 'ttl')) writer.add(at.of(pageFileUrl(page, 'ttl')), SHACL.shapesGraph, at.of(SHAPES_FILE))
  for (const [name, series] of Object.entries(site.series)) if (list(series.page).includes(page.url)) described.series.add(writer.as(PageSeriesObject, at.collection(name)))
}

function describeCollection(writer: Writer, name: string, { at, site }: IContext): void {
  const collection = site.collections[name]!
  const described = writer.describe(Collection, at.collection(name), collection)
  const entries = site.entries[name]
  if (entries) {
    /* Without an address, as its page has none for it */
    const shape = site.types[collection.memberType]?.shape ?? Entry
    for (const entry of Object.values(entries)) described.members.add(writer.create<Page>(shape, entry, [writer.typeClass(collection.memberType)]))
  } else for (const address of membersOf(collection.memberType, { at, site })) described.members.add(writer.as(PageObject, address))
}

/* The addresses of the members of a collection of what the site has already */
function membersOf(memberType: string, { at, site }: Pick<IContext, 'at' | 'site'>): string[] {
  if (memberType === 'Author') return Object.keys(site.authors).map(at.author)
  if (memberType === 'Link') return ownLinks(site).filter((name) => !site.links[name]!.url.startsWith('#')).map(at.link)
  if (memberType === 'PageSeries') return Object.keys(site.series).map(at.collection)
  const isListed = ({ url }: IPageData) => url !== NOT_FOUND_PAGE.url && url !== BOOKMARKS_PAGE.url
  return site.pages.filter((page) => page.type === memberType && isListed(page)).map(({ url }) => at.of(url))
}

function describeWebsite(writer: Writer, { at, site }: IContext): void {
  const described = writer.describe(Site, at.website, site.config)
  for (const { type, url } of site.pages) {
    if (type === 'FeedPage') described.feed = writer.as(FeedPage, at.of(url))
    else if (type === 'RobotsPage') described.robots = writer.as(RobotsPage, at.of(url))
    else if (url === NOT_FOUND_PAGE.url) described.notFoundPage = writer.as(PageObject, at.of(url))
    else described.pages.add(writer.as(PageObject, at.of(url)))
  }
  for (const url of site.assets) described.assets.add(writer.describedFile(url))
  for (const name of ownLinks(site)) described.links.add(writer.as(LinkObject, at.link(name)))
}
