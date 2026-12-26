/* The head: the page's title, description and address, for
   browsers, search engines and link previews, its stylesheets and its
   structured data. */
import { formatOf } from '../../config/mod.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import { absoluteUrl } from '../../utils/url.ts'
import { plainText } from '../../utils/markdown.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import articleMetadata from '../element/article-metadata.ts'
import pageFiles from '../element/page-files.ts'
import structuredData from '../element/structured-data.ts'

export default function head(site: ISite, page: IPage) {
  // Defaults
  const isHome = page.url === '/'
  const siteDefaults: Partial<ISite> = isHome ? site : {}
  const title = isHome || !page.title ? site.title : `${page.title} - ${site.title}`
  const description = plainText(page.description ?? siteDefaults.description ?? '')
  const url = absoluteUrl(site.url, page.url)
  const image = absoluteUrl(site.url, page.image ?? siteDefaults.image)
  const imageDescription = page.image ? page.imageDescription : siteDefaults.imageDescription
  const type = page.type === 'Article' ? 'article' : 'website'
  const [, ...otherFiles] = pageFiles(site, page)
  const locale = page.language?.replace('-', '_')

  // Template
  return html`<head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="${description}" />
    ${optional`<meta name="theme-color" content="${site.themeColor}">`}

    <link rel="canonical" href="${url}">
    ${site.favicon && html`<link rel="icon"${attributes({ type: formatOf(site.favicon)?.mediaType, href: site.favicon })}>`}
    ${optional`<link rel="apple-touch-icon" sizes="180x180" href="${site.touchIcon}">`}

    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    ${optional`<meta property="og:image" content="${image}" />`}
    ${image && optional`<meta property="og:image:alt" content="${imageDescription}" />`}
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="${type}" />
    <meta property="og:site_name" content="${site.title}" />
    ${optional`<meta property="og:locale" content="${locale}" />`}
    ${page.type === 'Article' && articleMetadata(site, page)}

    ${optional`<link type="application/atom+xml" rel="alternate" href="${absoluteUrl(site.url, site.feed?.url)}" title="${site.title}" />`}
    ${otherFiles.map((file) => html`<link type="${file.format?.mediaType}" rel="alternate" href="${absoluteUrl(site.url, file.url)}" />`)}

    ${list(site.stylesheet).map((url) => html`<link rel="stylesheet" href="${url}" />`)}
    <link href="/pagefind/pagefind-component-ui.css" rel="stylesheet" media="print" onload="this.media='all'">

    ${structuredData(site, page)}
  </head>`
}
