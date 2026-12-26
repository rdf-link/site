/* The page's structured data, as schema.org JSON-LD: the WebSite and its
   authors, who publish it, on every page; on pages of type Article, a
   TechArticle, its authors, and every CreativeWorkSeries it is part of, with its
   position in it when there is only one, as a position doesn't say in which; every author on the authors page, every series on the series
   page, a series on its own page, and on the page of a collection with a type of
   the site's own, every member, with the addresses that the type declares. */
import authorsNamed from '../../utils/authors.ts'
import { lastChanged, withTime } from '../../utils/date.ts'
import { list } from '../../utils/list.ts'
import { html, raw } from '../../utils/markup.ts'
import { absoluteUrl } from '../../utils/url.ts'
import { plainText, renderMarkdown } from '../../utils/markdown.ts'
import type { EntryValue, IAuthor, IEntry, IPage, IPropertyEntry, ISeries, ISeriesPart, ISite, IType } from '../../type/mod.ts'

export default function structuredData(site: ISite, page: IPage) {
  const publishers = authorsNamed(site, site.author)
  const nodes: object[] = [website(site, publishers)]
  const authors = [...publishers]
  if (page.type === 'Article') {
    const series = site.seriesOf(page)
    nodes.push(article(site, page, series, publishers))
    authors.push(...authorsNamed(site, page.author))
    nodes.push(...series.map((part) => seriesNode(site, part, publishers)))
  }
  if (page.type === 'CollectionPage') {
    const shown = site.collection(String(page.collection))
    const memberType = shown && 'memberType' in shown && shown.memberType
    if (memberType === 'Author') authors.push(...site.authors)
    if (memberType === 'PageSeries') nodes.push(...site.series.map((series) => seriesNode(site, series, publishers)))
    if (shown && 'type' in shown && shown.type) for (const entry of shown.entries ?? []) nodes.push(entryNode(site, entry, shown.type))
    if (shown && 'pages' in shown) nodes.push(seriesNode(site, shown, publishers))
  }
  /* Each author once: the site's is often the article's too */
  nodes.push(...[...new Set(authors)].map((author) => person(site, author)))

  /* < is escaped so that no text can end the script element */
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }, null, 2).replaceAll('<', '\\u003c')
  return html`<script type="application/ld+json">
${raw(json)}
</script>`
}

const reference = (id: string) => ({ '@id': id })

/* One alone, or a list of several, or nothing without any */
const authorReferences = (site: ISite, authors: IAuthor[]) => {
  const references = authors.map((author) => reference(authorId(site, author)))
  return references.length > 1 ? references : references[0]
}

/* On the homepage when no page lists them */
const authorId = (site: ISite, { id, url }: IAuthor) => absoluteUrl(site.url, url ?? `/#author-${id}`)

/* Never that of a page alone, as a series is not one */
const seriesId = (site: ISite, { id, url }: ISeries) => absoluteUrl(site.url, url?.includes('#') ? url : `${url ?? '/'}#series-${id}`)

const websiteId = (site: ISite) => absoluteUrl(site.url, '/#website')

const articleId = (site: ISite, page: IPage) => `${absoluteUrl(site.url, page.url)}#article`

function website(site: ISite, publishers: IAuthor[]) {
  return {
    '@type': 'WebSite',
    '@id': websiteId(site),
    url: absoluteUrl(site.url, '/'),
    name: site.title,
    description: site.description,
    publisher: authorReferences(site, publishers),
  }
}

function article(site: ISite, page: IPage, series: ISeriesPart[], publishers: IAuthor[]) {
  const authors = authorsNamed(site, page.author)
  const modified = lastChanged(page)
  return {
    '@type': 'TechArticle',
    '@id': articleId(site, page),
    url: absoluteUrl(site.url, page.url),
    headline: page.title,
    description: page.description,
    datePublished: page.dateIssued && withTime(page.dateIssued),
    dateModified: modified && withTime(modified),
    version: page.version && String(page.version),
    creativeWorkStatus: page.version && page.status?.toLowerCase(),
    keywords: page.tag ?? undefined,
    inLanguage: page.language,
    author: authorReferences(site, authors.length > 0 ? authors : publishers),
    publisher: authorReferences(site, publishers),
    isPartOf: [reference(websiteId(site)), ...series.map((part) => reference(seriesId(site, part)))],
    position: series.length === 1 ? series[0]?.position : undefined,
  }
}

function seriesNode(site: ISite, series: ISeries, publishers: IAuthor[]) {
  return {
    '@type': 'CreativeWorkSeries',
    '@id': seriesId(site, series),
    url: absoluteUrl(site.url, series.url),
    name: series.title,
    description: series.description,
    hasPart: series.pages.map((page) => (page.type === 'Article'
      ? reference(articleId(site, page))
      : { url: absoluteUrl(site.url, page.url) })),
    publisher: authorReferences(site, publishers),
  }
}

function entryNode(site: ISite, entry: IEntry, type: IType) {
  const own = Object.entries(type.property ?? {}).map(([name, property]) => {
    const values = list(entry[name]).filter((value) => value !== '').map((value) => jsonValue(site, value, property))
      .filter((value) => value !== undefined)
    return [term(property.path), values.length > 1 ? values : values[0]]
  })
  return {
    '@type': term(type.class),
    url: absoluteUrl(site.url, entry.url),
    name: entry.title,
    description: entry.description ?? undefined,
    ...Object.fromEntries(own),
  }
}

/* The terms of schema.org go by their names, as the context has them */
const term = (address: string) => address.replace(/^https?:\/\/schema\.org\/(?=\w+$)/, '')

function jsonValue(site: ISite, value: EntryValue, property: IPropertyEntry) {
  /* Nothing for a page that is left out of the site */
  if (property.class === 'Page' && !site.page(String(value))) return undefined
  if (property.class === 'Page' || property.datatype === 'File' || property.datatype === 'Url') return absoluteUrl(site.url, String(value))
  return property.datatype === 'Markdown' ? plainText(renderMarkdown(String(value))) : value
}

function person(site: ISite, author: IAuthor) {
  return {
    '@type': 'Person',
    '@id': authorId(site, author),
    url: absoluteUrl(site.url, author.url),
    name: author.authorName,
    image: absoluteUrl(site.url, author.authorPicture),
    description: author.authorBio && plainText(author.authorBio.value),
  }
}
