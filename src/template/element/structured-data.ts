/* The page's structured data, as schema.org JSON-LD: the WebSite and its
   authors, who publish it, on every page; on pages of type Article, a
   TechArticle, its authors, and every CreativeWorkSeries it is part of, with its
   position in it when there is only one, as a position doesn't say in which; every author on the authors page, every series on the series
   page, a series on its own page, and on the page of a collection with a type of
   the site's own, every member, with the addresses that the type declares. */
import type { File } from '@rdf-link/object/file'
import type { Author, CollectionPage, Page, PageDate, PageSeries } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import type { IOwnType, Website } from '../../object/mod.ts'
import { kindOf } from '../../rdf/mod.ts'
import { withTime } from '../../utils/date.ts'
import { textIn } from '../../utils/language.ts'
import { plainText, renderMarkdown } from '../../utils/markdown.ts'
import { html, raw } from '../../utils/markup.ts'
import { byName, lastChanged, titleOf } from '../../utils/order.ts'
import { localName } from '../../utils/words.ts'
import type { IPropertyEntry } from '../../type/mod.ts'
import { valuesOf } from './entry.ts'
import { tagsOf } from './tags.ts'

export default function structuredData(site: Website, page: Page) {
  const publishers = [...site.authors].sort(byName)
  const nodes: object[] = [website(site, page, publishers)]
  const authors = [...publishers]
  if (page.types.has(PAGE.Article)) {
    const series = site.seriesOf(page)
    nodes.push(article(site, page, series, publishers))
    authors.push(...[...page.authors].sort(byName))
    nodes.push(...series.map((part) => seriesNode(site, part.series, publishers)))
  }
  const shown = page.types.has(PAGE.CollectionPage) ? (page as CollectionPage).collection : undefined
  if (shown) {
    const memberType = site.memberTypeOf(shown)
    const type = site.typeOfClass(memberType)
    if (memberType === PAGE.Author) authors.push(...site.members<Author>(shown))
    if (memberType === PAGE.PageSeries) nodes.push(...site.members<PageSeries>(shown).map((series) => seriesNode(site, series, publishers)))
    if (type && type.subClassOf !== 'Page') for (const member of site.members(shown)) nodes.push(entryNode(site, page, member, type))
    const series = site.asSeries(shown)
    if (series) nodes.push(seriesNode(site, series, publishers))
  }
  /* Each author once: the site's is often the article's too */
  nodes.push(...[...new Map(authors.map((author) => [author.value, author])).values()].map((author) => person(site, author)))

  /* < is escaped so that no text can end the script element */
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }, null, 2).replaceAll('<', '\\u003c')
  return html`<script type="application/ld+json">
${raw(json)}
</script>`
}

const reference = ({ value }: { value: string }) => ({ '@id': value })

/* One alone, or a list of several, or nothing without any */
const oneOrAll = <Value>(values: Value[]) => (values.length > 1 ? values : values[0])

const articleId = (page: Page) => ({ value: `${page.value}#article` })

const absolute = (site: Website, url: string | undefined) => (url ? site.absolute(url) : undefined)

function website(site: Website, page: Page, publishers: Author[]) {
  return {
    '@type': 'WebSite',
    '@id': site.value,
    url: site.absolute('/'),
    name: textIn(site.title, page.languageTag),
    description: textIn(site.description, page.languageTag),
    publisher: oneOrAll(publishers.map(reference)),
  }
}

function article(site: Website, page: Page, series: { series: PageSeries, position: number }[], publishers: Author[]) {
  const authors = [...page.authors].sort(byName)
  const modified = lastChanged(page)
  return {
    '@type': 'TechArticle',
    '@id': articleId(page).value,
    url: page.value,
    headline: titleOf(page),
    description: textIn(page.description, page.languageTag),
    datePublished: page.dateIssued && withTime(page.dateIssued.text),
    dateModified: modified && withTime(modified.text),
    version: page.version,
    creativeWorkStatus: page.version && page.status && localName(page.status).toLowerCase(),
    keywords: oneOrAll(tagsOf(page)),
    inLanguage: page.languageTag,
    author: oneOrAll((authors.length > 0 ? authors : publishers).map(reference)),
    publisher: oneOrAll(publishers.map(reference)),
    isPartOf: [reference(site), ...series.map((part) => reference(part.series))],
    position: series.length === 1 ? series[0]?.position : undefined,
  }
}

function seriesNode(site: Website, series: PageSeries, publishers: Author[]) {
  return {
    '@type': 'CreativeWorkSeries',
    '@id': series.value,
    url: absolute(site, site.placeOf(series)),
    name: titleOf(series),
    description: titleOf({ title: series.description }),
    hasPart: (series.pages ?? []).map((page) => (page.types.has(PAGE.Article) ? reference(articleId(page)) : { url: page.value })),
    publisher: oneOrAll(publishers.map(reference)),
  }
}

function entryNode(site: Website, page: Page, item: Page, type: IOwnType) {
  const own = Object.entries(type.property ?? {}).map(([name, property]) =>
    [term(property.path), oneOrAll(valuesOf(item, name, property).map((value) => jsonValue(value, property)))])
  return {
    '@type': term(type.class),
    url: absolute(site, item.url),
    name: textIn(item.title, page.languageTag),
    description: textIn(item.description, page.languageTag),
    ...Object.fromEntries(own),
  }
}

/* The terms of schema.org go by their names, as the context has them */
const term = (address: string) => address.replace(/^https?:\/\/schema\.org\/(?=\w+$)/, '')

function jsonValue(value: unknown, property: IPropertyEntry) {
  const kind = kindOf(property)
  if (kind === 'Page' || kind === 'File') return (value as Page | File).value
  if (kind === 'Date') return (value as PageDate).text
  return kind === 'Markdown' ? plainText(renderMarkdown(String(value))) : value
}

function person(site: Website, author: Author) {
  return {
    '@type': 'Person',
    '@id': author.value,
    url: absolute(site, site.placeOf(author)),
    name: author.name,
    image: author.picture?.value,
    description: titleOf({ title: author.bio }),
  }
}
