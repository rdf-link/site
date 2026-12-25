/* The page's structured data, as schema.org JSON-LD: the WebSite and its
   author, who publishes it, on every page; on pages of type Article, a
   TechArticle, its author, and the CreativeWorkSeries it is part of, with its
   position in it; every author on the authors page, and every series on the
   series page. */
import { lastChanged, withTime } from '../../utils/date.ts'
import { html, raw } from '../../utils/markup.ts'
import { absoluteUrl } from '../../utils/url.ts'
import { plainText } from '../../utils/markdown.ts'
import type { IAuthor, IPage, ISeries, ISite } from '../../type/mod.ts'

export default function structuredData(site: ISite, page: IPage) {
  const publisher = site.findAuthor(site.author)
  const nodes: object[] = [website(site, publisher)]
  const authors = [publisher]
  if (page.type === 'Article') {
    const series = site.seriesOf(page)
    nodes.push(article(site, page, series, publisher))
    authors.push(site.findAuthor(page.author))
    if (series) nodes.push(seriesNode(site, series, publisher))
  }
  if (page.memberType === 'Author') authors.push(...site.authors)
  if (page.memberType === 'PageSeries') nodes.push(...site.series.map((series) => seriesNode(site, series, publisher)))
  /* Each author once: the site's is often the article's too */
  nodes.push(...[...new Set(authors.filter((author) => author !== undefined))].map((author) => person(site, author)))

  /* < is escaped so that no text can end the script element */
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }, null, 2).replaceAll('<', '\\u003c')
  return html`<script type="application/ld+json">
${raw(json)}
</script>`
}

const reference = (id: string) => ({ '@id': id })

const authorReference = (site: ISite, author: IAuthor | undefined) => author && reference(authorId(site, author))

/* On the homepage when no page lists them */
const authorId = (site: ISite, { id, url }: IAuthor) => absoluteUrl(site.url, url ?? `/#author-${id}`)

const seriesId = (site: ISite, { id, url }: ISeries) => absoluteUrl(site.url, url ?? `/#series-${id}`)

const websiteId = (site: ISite) => absoluteUrl(site.url, '/#website')

const articleId = (site: ISite, page: IPage) => `${absoluteUrl(site.url, page.url)}#article`

function website(site: ISite, publisher: IAuthor | undefined) {
  return {
    '@type': 'WebSite',
    '@id': websiteId(site),
    url: absoluteUrl(site.url, '/'),
    name: site.title,
    description: site.description,
    publisher: authorReference(site, publisher),
  }
}

function article(site: ISite, page: IPage, series: ReturnType<ISite['seriesOf']>, publisher: IAuthor | undefined) {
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
    author: authorReference(site, site.findAuthor(page.author) ?? publisher),
    publisher: authorReference(site, publisher),
    isPartOf: [reference(websiteId(site)), ...(series ? [reference(seriesId(site, series))] : [])],
    position: series?.position,
  }
}

function seriesNode(site: ISite, series: ISeries, publisher: IAuthor | undefined) {
  return {
    '@type': 'CreativeWorkSeries',
    '@id': seriesId(site, series),
    url: absoluteUrl(site.url, series.url),
    name: series.title,
    description: series.description,
    hasPart: series.pages.map((page) => (page.type === 'Article'
      ? reference(articleId(site, page))
      : { url: absoluteUrl(site.url, page.url) })),
    publisher: authorReference(site, publisher),
  }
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
