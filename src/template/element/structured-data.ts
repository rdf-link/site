/* The page's structured data, as schema.org JSON-LD: the WebSite and its
   authors, who publish it, on every page; on pages of type Article, a
   TechArticle, its authors, and every CreativeWorkSeries it is part of, with its
   position in it when there is only one, as a position doesn't say in which; every author on the authors page, every series on the series
   page, a series on its own page, and on the page of a collection with a type of
   the site's own, every member, with the addresses that the type declares. */
import type { Author, CollectionPage, Page, PageSeries } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import type { OwnType } from '../../shape/mod.ts'
import type { Website } from '../../site/mod.ts'
import { withTime } from '../../utils/date.ts'
import { html, raw } from '../../utils/markup.ts'
import { authorsOf, lastChanged, tagsOf, titleOf } from '../../utils/order.ts'
import { localName } from '../../utils/words.ts'
import type { View } from '../view.ts'

export default function structuredData(view: View) {
  const { page, site } = view
  const publishers = authorsOf(site)
  const nodes: object[] = [website(publishers, view)]
  const authors = [...publishers]
  if (page.types.has(PAGE.Article)) {
    const series = site.seriesOf(page)
    nodes.push(article(series, publishers, view))
    authors.push(...authorsOf(page))
    nodes.push(...series.map((part) => seriesNode(part.series, publishers, view)))
  }
  const shown = page.types.has(PAGE.CollectionPage) ? (page as CollectionPage).collection : undefined
  if (shown) {
    const { type } = site.kindOf(shown)
    const own = site.memberTypeOf(shown)
    if (type === 'Author') authors.push(...site.members<Author>(shown))
    if (type === 'PageSeries') nodes.push(...site.members<PageSeries>(shown).map((series) => seriesNode(series, publishers, view)))
    if (own && !own.isPage) for (const member of site.members(shown)) nodes.push(entryNode(member, own, view))
    const series = site.asSeries(shown)
    if (series) nodes.push(seriesNode(series, publishers, view))
  }
  /* Each author once: the site's is often the article's too */
  nodes.push(...[...new Map(authors.map((author) => [author.value, author])).values()].map((author) => person(author, view)))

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

const absolute = (url: string | undefined, site: Website) => (url ? site.absolute(url) : undefined)

function website(publishers: Author[], { site, text }: View) {
  return {
    '@type': 'WebSite',
    '@id': site.value,
    url: site.absolute('/'),
    name: text(site.title),
    description: text(site.description),
    publisher: oneOrAll(publishers.map(reference)),
  }
}

function article(series: { series: PageSeries, position: number }[], publishers: Author[], { page, site, text }: View) {
  const authors = authorsOf(page)
  const modified = lastChanged(page)
  return {
    '@type': 'TechArticle',
    '@id': articleId(page).value,
    url: page.value,
    headline: titleOf(page),
    description: text(page.description),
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

function seriesNode(series: PageSeries, publishers: Author[], { site, text }: View) {
  return {
    '@type': 'CreativeWorkSeries',
    '@id': series.value,
    url: absolute(site.placeOf(series), site),
    name: titleOf(series),
    description: text(series.description),
    hasPart: (series.pages ?? []).map((page) => (page.types.has(PAGE.Article) ? reference(articleId(page)) : { url: page.value })),
    publisher: oneOrAll(publishers.map(reference)),
  }
}

function entryNode(item: Page, type: OwnType, { site, text }: View) {
  const own = Object.entries(type.own).map(([name, property]) => [term(property.path), oneOrAll(property.of(item, name).map(property.declared.json))])
  return {
    '@type': term(type.class),
    url: absolute(item.url, site),
    name: text(item.title),
    description: text(item.description),
    ...Object.fromEntries(own),
  }
}

/* The terms of schema.org go by their names, as the context has them */
const term = (address: string) => address.replace(/^https?:\/\/schema\.org\/(?=\w+$)/, '')

function person(author: Author, { site, text }: View) {
  return {
    '@type': 'Person',
    '@id': author.value,
    url: absolute(site.placeOf(author), site),
    name: author.name,
    image: author.picture?.value,
    description: text(author.bio),
  }
}
