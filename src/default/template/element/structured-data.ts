/* The page's structured data, as schema.org JSON-LD: the WebSite and its
   authors, who publish it, on every page; on pages of type Article, a
   TechArticle, its authors, and every CreativeWorkSeries it is part of, with its
   position in it when there is only one, as a position doesn't say in which; every author on the authors page, every series on the series
   page, a series on its own page, and on the page of a collection with a type of
   the site's own, every member, with the addresses that the type declares. */
import { PageSeries, type Author, type Collection, type CollectionPage, type Page } from '../../../object/page/mod.ts'
import type { Site } from '../../../object/site/mod.ts'
import type { Type } from '../../../model/mod.ts'
import { placeOf } from '../../../site/mod.ts'
import { plainText } from '../../../utils/markdown.ts'
import { withTime } from '../../../utils/date.ts'
import { html, raw } from '../../../utils/markup.ts'
import { authorsOf, byTitle, lastChanged, tagsOf, titleOf } from '../../../utils/order.ts'
import { localName } from '../../../utils/words.ts'
import type { View } from '../../../view/mod.ts'
import { PAGE } from '../../../vocabulary/mod.ts'

export default function structuredData(view: View) {
  const { page, site, types } = view
  const publishers = authorsOf(site)
  const nodes: object[] = [website(publishers, view)]
  const authors = [...publishers]
  if (page.types.has(PAGE.Article)) {
    const series = [...page.series].sort(byTitle)
    nodes.push(article(series, publishers, view))
    authors.push(...authorsOf(page))
    nodes.push(...series.map((part) => seriesNode(part, publishers, view)))
  }
  const collection = page.types.has(PAGE.CollectionPage) ? (page as CollectionPage).collection : undefined
  const shown = collection && types.object<Collection>(collection)
  if (shown) {
    const type = types.memberTypeOf(shown)
    if (type?.name === 'Author') authors.push(...types.members<Author>(shown))
    if (type?.name === 'PageSeries') nodes.push(...types.members<PageSeries>(shown).map((series) => seriesNode(series, publishers, view)))
    if (type?.isOwn && !type.is('Page')) for (const member of types.members(shown)) nodes.push(entryNode(member, type, view))
    if (shown instanceof PageSeries) nodes.push(seriesNode(shown, publishers, view))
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

const absolute = (url: string | undefined, site: Site) => (url ? site.absolute(url) : undefined)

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

function article(series: PageSeries[], publishers: Author[], { page, site, text }: View) {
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
    version: page.versionNumber,
    creativeWorkStatus: page.versionNumber && page.status && localName(page.status).toLowerCase(),
    keywords: oneOrAll(tagsOf(page).map(({ name }) => name)),
    inLanguage: page.languageTag,
    author: oneOrAll((authors.length > 0 ? authors : publishers).map(reference)),
    publisher: oneOrAll(publishers.map(reference)),
    isPartOf: [reference(site), ...series.map((part) => reference(part))],
    position: series.length === 1 ? series[0]?.positionOf(page) : undefined,
  }
}

function seriesNode(series: PageSeries, publishers: Author[], { site, text }: View) {
  return {
    '@type': 'CreativeWorkSeries',
    '@id': series.value,
    url: absolute(placeOf(series, site), site),
    name: titleOf(series),
    description: text(series.description),
    hasPart: (series.pages ?? []).map((page) => (page.types.has(PAGE.Article) ? reference(articleId(page)) : { url: page.value })),
    publisher: oneOrAll(publishers.map(reference)),
  }
}

function entryNode(item: Page, type: Type, { site, text, types }: View) {
  const own = type.own.map((property) => {
    const { datatype, kind, path } = property
    /* A Url can be on the site */
    const json = (value: any) => (datatype === 'Url' ? site.absolute(String(value)) : kind ? kind.json?.(value) ?? value : value.value)
    return [term(path), oneOrAll(property.of(item, types.toObject).map(json))]
  })
  return {
    '@type': term(type.class),
    /* First, whatever the order of the type */
    url: undefined,
    name: text(item.title),
    description: text(item.description),
    ...Object.fromEntries(own),
  }
}

/* The terms of schema.org go by their names, as the context has them */
const term = (address: string) => address.replace(/^https?:\/\/schema\.org\/(?=\w+$)/, '')

function person(author: Author, { renderMarkdown, site, text }: View) {
  return {
    '@type': 'Person',
    '@id': author.value,
    url: absolute(placeOf(author, site), site),
    name: author.name,
    image: author.picture?.value,
    description: plainText(renderMarkdown(text(author.bio) ?? '')) || undefined,
  }
}
