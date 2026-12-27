/* Writes all that a site says as RDF, in the terms of the ontologies, with the objects of
   @rdf-link/object, and those of the site's own types.

   Each page has a graph of its own, which its Turtle is: the page itself, with its files, then
   what has its address there, such as the authors on the page that lists them. That of the
   homepage has the site too, with its files, its links, and the feed and robots.txt, which
   have no Turtle of their own. They are written apart as an object replaces what
   others say of the same thing, and read together, as things refer to each other. */
import { File, Format } from '@rdf-link/object/file'
import { Author, Collection, FeedPage, Link, Page, PageContribution, PageSeries, RobotsPage } from '@rdf-link/object/page'
import { PageDefaults, Site } from '@rdf-link/object/site'
import { DC, FILE, PAGE, RDF, SHACL, SITE } from '@rdf-link/vocabulary'
import { DataFactory, Store, type BlankNode, type NamedNode } from 'n3'
import { FORMATS, formatOf } from '../config/mod.ts'
import { BOOKMARKS_PAGE, filesOf, hasFormat, isFixed, NOT_FOUND_PAGE, pageFileUrl, SHAPES, valuesOf } from '../content/mod.ts'
import type { ByLanguage, IEntry, IFrontMatter, IPageData, ISiteData, IUserAgents, OneOrMore } from '../type/mod.ts'
import { withSeconds } from '../utils/date.ts'
import { list } from '../utils/list.ts'
import { plainText, renderMarkdown } from '../utils/markdown.ts'
import { addresses } from './address.ts'
import { declaredClass, kindOf } from './declared.ts'

const { blankNode, namedNode } = DataFactory

type Node = NamedNode | BlankNode
type Kind<Thing> = new (term: Node, dataset: Store, factory: typeof DataFactory) => Thing

export interface IDescription {
  /* All that the site says */
  data: Store
  /* What each page says, by its url */
  graphs: Map<string, Store>
}

/* Those of one value or more that aren't empty */
const written = <Value>(value: OneOrMore<Value> | null | undefined) => list(value).filter((item) => item !== null && item !== undefined && item !== '')

/* Text with a language has to say which, and und is for one that isn't known */
const languageOf = ({ language }: { language?: string | null | undefined } = {}) => language || 'und'

/* Text in the language given, or in those that it says */
function setText(texts: Map<string, string>, value: ByLanguage | null | undefined, language: string): void {
  if (!value) return
  for (const [tag, text] of typeof value === 'string' ? [[language, value] as const] : Object.entries(value)) texts.set(tag, text)
}

const addAll = <Value>(set: Set<Value>, values: Iterable<Value>) => { for (const value of values) set.add(value) }

/* The full address of a term that is written as its name, such as Draft */
const named = (terms: Record<string, string>, name: string) => terms[name]!

/* The class of a page, or of the members of a collection */
export const classOf = (site: ISiteData, type: string): string =>
  site.types[type]?.class ?? (/^https?:/.test(type) ? type : named(PAGE, type))

/* The formats are the same for every site, so no page says them */
function formats(): Store {
  const data = new Store()
  for (const [name, { mediaType, extension }] of Object.entries(FORMATS)) {
    const format = new Format(named(FILE, name), data, DataFactory)
    data.addQuad(namedNode(format.value), namedNode(RDF.type), namedNode(FILE.Format))
    format.mediaType = mediaType
    addAll(format.extensions, list(extension))
  }
  return data
}

export function describeSite(site: ISiteData): IDescription {
  const { config } = site
  const at = addresses(site)
  const pages = new Map(site.pages.map((page) => [page.url, page]))
  const graphs = new Map<string, Store>(['/', ...pages.keys()].map((url) => [url, new Store()]))
  const homeLanguage = languageOf(pages.get('/') ?? config.pageDefaults ?? undefined)
  const usedLinks = new Set(Object.keys(site.links).filter((name) => site.links[name]!.isOwn))
  const classes = new Map(Object.entries(site.types).map(([name, type]) => [name, declaredClass(type)]))

  /* What writes to the graph of a page */
  const writer = (data: Store, language: string) => {
    /* A thing, as an object that writes its properties there */
    const as = <Thing>(Kind: Kind<Thing>, term: string | Node): Thing => new Kind(typeof term === 'string' ? namedNode(term) : term, data, DataFactory)
    const add = (subject: string | Node, predicate: string, object: string) =>
      data.addQuad(typeof subject === 'string' ? namedNode(subject) : subject, namedNode(predicate), namedNode(object))
    const typed = <Thing>(Kind: Kind<Thing>, term: string | Node, ...types: string[]) => {
      for (const type of types) add(term, RDF.type, type)
      return as(Kind, term)
    }

    const link = (name: string) => {
      usedLinks.add(name)
      return at.link(name)
    }
    /* A page of the site, by its address, or a link, by its name or address. A link to a page
       of the site says no more than that page. Nothing for a page that is left out */
    const referred = (name: string): string[] => {
      const url = site.links[name]?.url ?? name
      if (pages.has(url)) return [at.of(url)]
      const found = site.links[name] ? name : Object.keys(site.links).find((key) => site.links[key]!.url === name)
      return found ? [link(found)] : []
    }
    /* For navigation, it does, as it can have an icon */
    const navigated = (name: string): string[] => {
      const found = site.links[name] ? name : Object.keys(site.links).find((key) => site.links[key]!.url === name)
      return found ? [link(found)] : referred(name)
    }
    const isLeftOut = (url: string) => site.unpublished.some((page) => page.url === url)
    const pageAt = (url: string) => (isLeftOut(url) ? [] : [as(Page, at.of(url))])
    const pagesAt = (urls: OneOrMore<string> | null | undefined) => written(urls).flatMap(pageAt)
    const refer = (names: OneOrMore<string> | null | undefined) => written(names).flatMap(referred)
    const pagesNamed = (names: OneOrMore<string> | null | undefined) => refer(names).map((id) => as(Page, id))
    const authorsOf = (names: OneOrMore<string> | null | undefined) => written(names).map((name) => as(Author, at.author(name)))
    /* As a whole, rather than the part of it that an icon shows */
    const file = (url: string) => as(File, at.of(url.replace(/#.*$/, '')))
    const format = (extension: string) => as(Format, named(FILE, Object.keys(FORMATS).find((name) => list(FORMATS[name]!.extension).includes(extension))!))

    const describeFile = (url: string) => {
      const described = file(url)
      add(described.value, RDF.type, FILE.File)
      described.url = url.replace(/#.*$/, '')
      const found = formatOf(url)
      if (found) described.format = format(list(found.extension)[0]!)
      return described
    }

    /* What a page has in its front matter, or its defaults. A FeedPage has every property that
       a page can, and can have several collections */
    const describeProperties = (node: string | Node, values: IFrontMatter, extensions: string[], own = languageOf(values)) => {
      const described = as(FeedPage, node)
      setText(described.title, values.title, own)
      setText(described.description, values.description, own)
      if (values.url) described.url = values.url
      addAll(described.formats, extensions.map(format))
      addAll(described.authors, authorsOf(values.author))
      for (const { author, description } of written(values.contribution)) {
        const contribution = typed(PageContribution, blankNode(), PAGE.PageContribution)
        contribution.author = as(Author, at.author(author))
        setText(contribution.description, description, own)
        described.contributions.add(contribution)
      }
      addAll(described.about, written(values.about))
      addAll(described.tags, written(values.tag).map((tag) => ({ string: tag, lang: own })))
      described.languageTag = values.language || undefined
      described.image = values.image ? file(values.image) : undefined
      setText(described.imageDescription, values.imageDescription, own)
      described.dateCreated = withSeconds(values.dateCreated)
      described.dateIssued = withSeconds(values.dateIssued)
      described.dateModified = withSeconds(values.dateModified)
      described.version = values.version || undefined
      described.status = values.status ? PAGE[values.status] : undefined
      for (const prior of written(values.priorVersion)) {
        const { url, version } = typeof prior === 'string' ? { url: prior, version: undefined } : prior
        for (const other of pageAt(url)) {
          if (version) other.version = version
          described.priorVersions.add(other)
        }
      }
      addAll(described.replacedBy, pagesNamed(values.isReplacedBy))
      for (const { url, language: tag } of written(values.translation)) {
        for (const other of pageAt(url)) {
          other.languageTag = tag
          described.translations.add(other)
        }
      }
      const parents = pagesAt(values.parent)
      if (parents.length > 0) described.parents = parents
      addAll(described.related, pagesNamed(values.related))
      addAll(described.citations, refer(values.citation))
      /* The feed's default is articles, even on a site without that collection */
      addAll(described.collections, written(values.collection).filter((name) => Object.hasOwn(site.collections, name) || Object.hasOwn(site.series, name)).map((name) => as(Collection, at.collection(name))))
      described.pageSize = values.pageSize ?? undefined
      described.headingStyle = values.headingStyle ? PAGE[values.headingStyle] : undefined
      described.template = values.template || undefined
      described.outlineMinLevel = values.outlineMinLevel ?? undefined
      described.outlineMaxLevel = values.outlineMaxLevel ?? undefined
      addAll(described.scripts, written(values.script).map(file))
      described.published = values.published ?? undefined
      described.inFeed = values.inFeed ?? undefined
      described.inSearch = values.inSearch ?? undefined
      described.inSitemap = values.inSitemap ?? undefined
      return described
    }

    /* The properties that a type of the site's own declares, on an object of its class */
    const describeOwn = (type: string, node: string | Node, values: object) => {
      const Declared = classes.get(type)
      if (!Declared) return
      const described = as(Declared as unknown as Kind<Record<string, unknown>>, node)
      for (const [name, property] of Object.entries(site.types[type]!.property ?? {})) {
        const kind = kindOf(property)
        const mapped = written((values as Record<string, OneOrMore<unknown>>)[name]).flatMap((value): unknown[] => {
          if (kind === 'Page') return pageAt(String(value))
          if (kind === 'File') return [file(String(value))]
          if (kind === 'Url') return [at.of(String(value))]
          return [kind === 'Date' ? withSeconds(String(value)) : value]
        })
        if (property.maxCount === 1) described[name] = mapped[0]
        else addAll(described[name] as Set<unknown>, mapped)
      }
    }

    const describePage = (page: IPageData) => {
      const id = at.of(page.url)
      const files = filesOf(page)
      typed(Page, id, ...new Set([classOf(site, page.type), ...(site.types[page.type] ? [PAGE.Page] : [])]))
      const described = describeProperties(id, page, files.map((url) => url.slice(url.lastIndexOf('.') + 1)))
      describeOwn(page.type, id, page)
      if (hasFormat(page, 'md')) described.content = file(pageFileUrl(page, 'md'))
      addAll(described.series, Object.entries(site.series).filter(([, series]) => list(series.page).includes(page.url)).map(([name]) => as(PageSeries, at.collection(name))))
      if (page.type === 'RobotsPage') {
        const { allowedUserAgent, disallowedUserAgent } = page as IUserAgents
        const robots = as(RobotsPage, id)
        addAll(robots.allowedUserAgents, written(allowedUserAgent))
        addAll(robots.disallowedUserAgents, written(disallowedUserAgent))
      }
      if (!isFixed(page)) for (const url of files) add(id, DC.hasFormat, at.of(url))
      files.forEach(describeFile)
      if (hasFormat(page, 'ttl')) add(at.of(pageFileUrl(page, 'ttl')), SHACL.shapesGraph, at.of(SHAPES))
    }

    /* Without an address, as its page has none for it. Its title, description and url are those
       that a page has */
    const describeEntry = (entry: IEntry, memberType: string) => {
      const described = typed(Page, blankNode(), classOf(site, memberType))
      setText(described.title, entry.title, language)
      setText(described.description, entry.description, language)
      if (entry.url) described.url = entry.url
      describeOwn(memberType, described as unknown as Node, entry)
      return described
    }

    const describeCollection = (name: string) => {
      const { title, description, memberType } = site.collections[name]!
      const described = typed(Collection, at.collection(name), PAGE.Collection)
      setText(described.title, title, language)
      setText(described.description, description, language)
      described.memberTypes.add(classOf(site, memberType))
      const entries = site.entries[name]
      addAll(described.members, entries
        ? Object.values(entries).map((entry) => describeEntry(entry, memberType))
        : membersOf(memberType).map((id) => as(Page, id)))
    }

    const describeSeries = (name: string) => {
      const { title, description, page: urls } = site.series[name]!
      const described = typed(PageSeries, at.collection(name), PAGE.PageSeries)
      setText(described.title, title, language)
      setText(described.description, description, language)
      const members = pagesAt(urls)
      if (members.length > 0) described.pages = members
    }

    const describeAuthor = (name: string) => {
      const { authorName, authorBio, authorLink, authorPicture } = site.authors[name]!
      const described = typed(Author, at.author(name), PAGE.Author)
      described.name = authorName
      if (authorPicture) described.picture = file(authorPicture)
      if (authorBio) setText(described.bio, plainText(renderMarkdown(authorBio)), language)
      addAll(described.links, refer(authorLink))
    }

    const describeLink = (name: string) => {
      const { title, url, icon, tag, dateReferenced } = site.links[name]!
      const described = typed(Link, at.link(name), PAGE.Link)
      setText(described.title, title, language)
      described.url = url
      if (icon) described.icon = describeFile(icon)
      addAll(described.tags, written(tag).map((string) => ({ string, lang: language })))
      described.dateReferenced = withSeconds(dateReferenced)
    }

    const describeDefaults = (values: IFrontMatter): PageDefaults => {
      const defaults = typed(PageDefaults, blankNode(), SITE.PageDefaults)
      describeProperties(defaults as unknown as Node, values, written(values.format))
      return defaults
    }

    const describeWebsite = () => {
      const described = typed(Site, at.website, SITE.Site)
      const { searchFilter } = config
      setText(described.title, config.title, language)
      setText(described.description, config.description, language)
      described.url = config.url
      addAll(described.authors, authorsOf(config.author))
      described.copyrightNotice = config.copyrightNotice || undefined
      described.codeLicense = refer(config.codeLicense)[0]
      described.repository = config.repository || undefined
      described.image = config.image ? file(config.image) : undefined
      setText(described.imageDescription, config.imageDescription, language)
      described.logo = config.logo ? describeFile(config.logo) : undefined
      described.favicon = config.favicon ? describeFile(config.favicon) : undefined
      described.touchIcon = config.touchIcon ? describeFile(config.touchIcon) : undefined
      described.themeColor = config.themeColor || undefined
      addAll(described.stylesheets, written(config.stylesheet).map(describeFile))
      const [header, footer] = [config.headerNavigation, config.footerNavigation].map((names) => written(names).flatMap(navigated).map((id) => as(Page, id)))
      if (header!.length > 0) described.headerNavigation = header
      if (footer!.length > 0) described.footerNavigation = footer
      const filters = searchFiltersOf(searchFilter)
      if (filters.length > 0) described.searchFilters = filters.map((name) => (name === 'type' ? RDF.type : named(PAGE, name)))
      if (config.pageDefaults) {
        const { override, ...values } = config.pageDefaults
        described.pageDefaults = describeDefaults(values)
        for (const one of list(override)) {
          const defaults = describeDefaults(valuesOf(one))
          addAll(defaults.targetClasses, written(one.targetClass).map((name) => classOf(site, name)))
          addAll(defaults.targetNodes, written(one.targetNode).map((url) => as(Page, at.of(url))))
          described.pageDefaults.overrides.add(defaults)
        }
      }
      for (const page of site.pages) {
        const id = at.of(page.url)
        if (page.type === 'FeedPage') described.feed = as(FeedPage, id)
        else if (page.type === 'RobotsPage') described.robots = as(RobotsPage, id)
        else if (page.url === NOT_FOUND_PAGE.url) described.notFoundPage = as(Page, id)
        else described.pages.add(as(Page, id))
      }
      addAll(described.assets, site.assets.map(describeFile))
      addAll(described.links, Object.keys(site.links).filter((name) => site.links[name]!.isOwn).map((name) => as(Link, at.link(name))))
    }

    return { describeAuthor, describeCollection, describeLink, describePage, describeSeries, describeWebsite }
  }

  /* The addresses of the members of a collection of what the site has already */
  const membersOf = (memberType: string): string[] => {
    if (memberType === 'Author') return Object.keys(site.authors).map(at.author)
    if (memberType === 'Link') return Object.keys(site.links).filter((name) => site.links[name]!.isOwn && !site.links[name]!.url.startsWith('#')).map(at.link)
    if (memberType === 'PageSeries') return Object.keys(site.series).map(at.collection)
    return site.pages.filter((page) => page.type === memberType && ![NOT_FOUND_PAGE.url, BOOKMARKS_PAGE.url].includes(page.url)).map(({ url }) => at.of(url))
  }

  /* That of the page where something has its place */
  const writerAt = (id: string) => {
    const url = id.replace(/#.*$/, '').slice(at.base.length)
    return writer(graphs.get(url)!, url === '/' ? homeLanguage : languageOf(pages.get(url)))
  }
  const home = writerAt(at.website)
  for (const page of site.pages) (isFixed(page) ? home : writerAt(at.of(page.url))).describePage(page)
  for (const name of Object.keys(site.collections)) writerAt(at.collection(name)).describeCollection(name)
  for (const name of Object.keys(site.series)) writerAt(at.collection(name)).describeSeries(name)
  for (const name of Object.keys(site.authors)) writerAt(at.author(name)).describeAuthor(name)
  home.describeWebsite()
  for (const name of usedLinks) home.describeLink(name)

  const data = formats()
  for (const graph of graphs.values()) data.addQuads([...graph])
  return { data, graphs }
}

/* Their names, with or without what each is called */
export const searchFiltersOf = (searchFilter: ISiteData['config']['searchFilter']): string[] =>
  (typeof searchFilter === 'object' && searchFilter && !Array.isArray(searchFilter) ? Object.keys(searchFilter) : written(searchFilter))
