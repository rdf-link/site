/* What the site says of a page, as RDF in Turtle, in the terms of the ontologies: the page
   itself, with its files, then what has its address there, such as the authors on the page
   that lists them. The homepage has the site too, with its files, its links, and the feed
   and robots.txt, which have no Turtle of their own. Only the text of pages is not there.

   The range of a property, in its ontology, says how its values are written. One that a
   site's own type declares has its datatype, or class, instead. */
import { DataFactory, Writer, type NamedNode, type Term } from 'n3'
import { FORMATS } from '../../config/mod.ts'
import { DEFAULT_TYPES, LISTED_CLASSES, RANGES } from '../../data/mod.ts'
import { authorId, collectionId, websiteId } from '../../utils/address.ts'
import { list } from '../../utils/list.ts'
import { plainText } from '../../utils/markdown.ts'
import { absoluteUrl } from '../../utils/url.ts'
import type { ICollection, IDefaultPropertyEntry, IEntry, IFile, IPage, IPropertyEntry, ISeries, ISite } from '../../type/mod.ts'
import pageFiles, { hasFormat, isFixed, pageFileUrl } from '../element/page-files.ts'
import { PAGE_TYPES } from '../element/list.ts'

const DC = 'http://purl.org/dc/terms/'
const FILE = 'https://ns.rdf.link/file/'
const PAGE = 'https://ns.rdf.link/page/'
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const RDFS = 'http://www.w3.org/2000/01/rdf-schema#'
const SITE = 'https://ns.rdf.link/site/'
const XSD = 'http://www.w3.org/2001/XMLSchema#'

const { literal, namedNode } = DataFactory

type Properties = Record<string, Partial<IDefaultPropertyEntry> | IPropertyEntry>
type Values = Record<string, unknown>

/* A property with one of its values */
interface IStatement {
  predicate: NamedNode
  object: Term
}

const statement = (predicate: string, object: Term): IStatement => ({ predicate: namedNode(predicate), object })

const typed = (...types: string[]) => [...new Set(types)].map((type) => statement(`${RDF}type`, namedNode(type)))

const propertiesOf = (type: string): Properties => DEFAULT_TYPES[type]?.property ?? {}

const isObject = (value: unknown): value is Values => typeof value === 'object' && value !== null && !Array.isArray(value)

export default function turtle(site: ISite, page: IPage): string {
  const writer = new Writer({ prefixes: { dc: DC, file: FILE, page: PAGE, site: SITE, xsd: XSD } })
  const address = absoluteUrl(site.url, page.url)
  const absolute = (url: string) => absoluteUrl(site.url, url)
  /* Text with a language has to say which, and und is for one that isn't known */
  const languageOf = (other: IPage) => other.language ?? 'und'

  /* What is said of other things on the way, written after */
  const later: [string, IStatement[]][] = []

  const add = (subject: string, statements: IStatement[]) => {
    for (const { predicate, object } of statements) writer.addQuad(namedNode(subject), predicate, object as NamedNode)
  }

  /* The full address of what a value refers to: none for a page that is left out of the
     site, or for a place in the page */
  const referred = (value: string, referredClass: string | null | undefined): string | undefined => {
    if (referredClass === 'Author') {
      const author = site.findAuthor(value)
      return author && authorId(site, author)
    }
    if (referredClass === 'Collection') {
      const collection = site.collection(value)
      return collection && collectionId(site, collection)
    }
    const url = referredClass === 'Link' ? site.reference(value)?.url : value
    if (!url || url.startsWith('#') || site.unpublished.some((other) => other.url === url)) return undefined
    return absolute(url)
  }

  const date = (value: string) => (value.length === 10 ? literal(value, namedNode(`${XSD}date`))
    /* With seconds, which a time in RDF has to have */
    : literal(value.replace(/T(\d{2}:\d{2})(?!:)/, 'T$1:00'), namedNode(`${XSD}dateTime`)))

  /* A value of a property, or undefined without what it refers to */
  const term = (property: Properties[string], value: unknown, language: string): Term | undefined => {
    const path = property.path ?? ''
    const range = RANGES.get(path)
    const node = 'node' in property && property.node ? propertiesOf(property.node) : 'property' in property ? property.property : undefined
    if (isObject(value) && node) return nested(property, node, value, language)

    const text = String(value)
    if (path === `${FILE}format`) return namedNode(FILE + Object.keys(FORMATS).find((name) => list(FORMATS[name]!.extension).includes(text)))
    if (path === `${SITE}searchFilter`) return namedNode(text === 'type' ? `${RDF}type` : PAGE + text)
    if (range === `${RDF}langString`) return literal(text, language)
    if (range === `${RDFS}Literal` || (!range && property.datatype === 'Date')) return date(text)
    if (range === `${XSD}string`) return literal(text)
    if (range?.startsWith(XSD)) return literal(text, namedNode(range))
    if (range && LISTED_CLASSES.has(range)) return namedNode(range.slice(0, range.lastIndexOf('/') + 1) + text)
    if (!range && !property.class && !['File', 'Url'].includes(property.datatype ?? '')) return ownLiteral(property.datatype, value)
    const url = referred(text, property.class)
    /* A file as a whole, rather than the part of it that an icon shows */
    return url ? namedNode(range === `${FILE}File` ? url.replace(/#.*$/, '') : url) : undefined
  }

  const ownLiteral = (datatype: string | null | undefined, value: unknown) => {
    if (datatype === 'Boolean') return literal(String(value), namedNode(`${XSD}boolean`))
    if (datatype === 'Integer') return literal(String(value), namedNode(`${XSD}integer`))
    if (datatype === 'Number') return literal(String(value), namedNode(`${XSD}double`))
    return literal(String(value))
  }

  /* What is written in place: a thing with an address, such as a translation, or without
     one, such as a contribution */
  const nested = (property: Properties[string], node: Properties, { url, ...values }: Values, language: string): Term | undefined => {
    const type = 'node' in property && property.node ? typed(DEFAULT_TYPES[property.node]!.class) : []
    const statements = [...type, ...described(node, values, language)]
    if (!url) return writer.blank(statements as Parameters<typeof writer.blank>[0])
    const subject = referred(String(url), 'Page')
    if (!subject) return undefined
    later.push([subject, statements])
    return namedNode(subject)
  }

  /* The values of the properties given. One left empty has none */
  const described = (properties: Properties, values: Values, language: string): IStatement[] =>
    Object.entries(properties).flatMap(([name, property]) => {
      if (name === 'type' || !property.path) return []
      const written = values[name]
      if (isObject(written) && 'uniqueLang' in property && property.uniqueLang) {
        return Object.entries(written).map(([tag, text]) => statement(property.path!, literal(String(text), tag)))
      }
      const terms = (Array.isArray(written) ? written : [written]).filter((value) => value !== undefined && value !== null && value !== '')
        .map((value) => term(property, value, language)).filter((value) => value !== undefined)
      if (RANGES.get(property.path) !== `${RDF}List`) return terms.map((value) => statement(property.path!, value))
      return terms.length > 0 ? [statement(property.path, writer.list(terms as NamedNode[]))] : []
    })

  const addFile = ({ url, format }: IFile) => {
    const name = Object.keys(FORMATS).find((key) => FORMATS[key] === format)
    add(absolute(url), [...typed(`${FILE}File`), statement(`${FILE}url`, literal(url, namedNode(`${XSD}anyURI`))),
      ...(name ? [statement(`${FILE}format`, namedNode(FILE + name))] : [])])
  }

  const addPage = (other: IPage) => {
    const declared = site.type(other.type) ?? DEFAULT_TYPES[other.type]
    const types = PAGE_TYPES.includes(other.type) || !declared ? [PAGE + other.type]
      : Object.hasOwn(DEFAULT_TYPES, other.type) ? [declared.class] : [declared.class, `${PAGE}Page`]
    const files = pageFiles(site, other)
    const subject = absolute(other.url)
    /* HTML is a format of every page, written or not */
    const format = files.map(({ url }) => url.slice(url.lastIndexOf('.') + 1))
    add(subject, [
      ...typed(...types),
      ...described({ ...propertiesOf('Page'), ...declared?.property }, { ...other, ...other.texts, format }, languageOf(other)),
      ...(hasFormat(other, 'md') ? [statement(`${PAGE}content`, namedNode(absolute(pageFileUrl(other, 'md'))))] : []),
      ...site.seriesOf(other).map((series) => statement(`${PAGE}series`, namedNode(collectionId(site, series)))),
      ...(isFixed(site, other) ? [] : files.map(({ url }) => statement(`${DC}hasFormat`, namedNode(absolute(url))))),
    ])
    files.forEach(addFile)
  }

  const addCollection = (collection: ICollection | ISeries) => {
    const texts = { title: collection.title, description: collection.description }
    const properties = propertiesOf('PageSeries')
    if ('pages' in collection) {
      add(collectionId(site, collection), [...typed(`${PAGE}PageSeries`),
        ...described(properties, { ...texts, page: collection.pages.map(({ url }) => url) }, languageOf(page))])
      return
    }
    const { memberType, entries, type } = collection
    const memberClass = type?.class ?? site.type(memberType)?.class ?? (/^https?:/.test(memberType) ? memberType : PAGE + memberType)
    add(collectionId(site, collection), [...typed(`${PAGE}Collection`), ...described(properties, texts, languageOf(page)),
      statement(`${PAGE}memberType`, namedNode(memberClass))])
    entries?.forEach((entry, index) => addEntry(entry, index, memberClass, type?.property ?? {}))
  }

  /* Without an address, as its page has none for it */
  const addEntry = (entry: IEntry, index: number, memberClass: string, properties: Properties) => {
    const { title, description, url } = propertiesOf('Page')
    const subject = DataFactory.blankNode(`entry${index}`)
    const statements = [...typed(memberClass), ...described({ title: title!, description: description!, url: url!, ...properties }, entry, languageOf(page))]
    for (const { predicate, object } of statements) writer.addQuad(subject, predicate, object as NamedNode)
  }

  const addSite = () => {
    const pages = site.pages.filter((other) => other !== site.notFoundPage && !isFixed(site, other))
    const addresses = (name: string, urls: string[]) => urls.map((url) => statement(SITE + name, namedNode(absolute(url))))
    const { feed, notFoundPage, robots, defaults, ...properties } = propertiesOf('Site')
    const { searchFilter } = site
    add(websiteId(site), [
      ...typed(`${SITE}Site`),
      ...described(properties, { ...site, ...site.texts, searchFilter: isObject(searchFilter) ? Object.keys(searchFilter) : searchFilter }, languageOf(page)),
      ...list(site.defaults).map(({ pageType, ...values }) => {
        const type = pageType && (site.type(pageType)?.class ?? PAGE + pageType)
        return statement(`${SITE}defaults`, writer.blank([...typed(`${SITE}Defaults`), ...(type ? [statement(`${SITE}pageType`, namedNode(type))] : []),
          ...described(propertiesOf('Page'), values, values.language ?? 'und')] as Parameters<typeof writer.blank>[0]))
      }),
      ...addresses('page', pages.map(({ url }) => url)),
      ...addresses('feed', site.feed ? [site.feed.url] : []),
      ...addresses('notFoundPage', [site.notFoundPage.url]),
      ...addresses('robots', site.robots ? [site.robots.url] : []),
      ...addresses('asset', site.assets.map(({ url }) => url)),
      ...addresses('link', site.ownLinks.map(({ url }) => url).filter((url) => !url.startsWith('#'))),
    ])
    for (const other of [site.feed, site.robots]) if (other) addPage(other)
    site.assets.forEach(addFile)
    for (const link of site.ownLinks) {
      if (link.url.startsWith('#')) continue
      /* A page of the site has its own title and address */
      const { title, url, ...others } = propertiesOf('Link')
      add(absolute(link.url), [...typed(`${PAGE}Link`), ...described(site.page(link.url) ? others : { title: title!, url: url!, ...others }, { ...link }, languageOf(page))])
    }
  }

  addPage(page)
  const isHere = (id: string) => id.startsWith(`${address}#`)
  for (const collection of site.collections) if (isHere(collectionId(site, collection))) addCollection(collection)
  for (const author of site.authors) {
    if (!isHere(authorId(site, author))) continue
    add(authorId(site, author), [...typed(`${PAGE}Author`),
      ...described(propertiesOf('Author'), { ...author, authorBio: author.authorBio && plainText(author.authorBio.value) }, languageOf(page))])
  }
  if (isHere(websiteId(site))) addSite()
  for (const [subject, statements] of later) add(subject, statements)

  let text = ''
  /* Called at once, as it writes to no stream */
  writer.end((error, result) => {
    if (error) throw error
    text = result ?? ''
  })
  return text.trimEnd()
}
