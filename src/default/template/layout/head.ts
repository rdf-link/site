/* The head: the page's title, description and address, for
   browsers, search engines and link previews, its stylesheets and its
   structured data. */
import { plainText } from '../../../utils/markdown.ts'
import { attributes, html, optional } from '../../../utils/markup.ts'
import { nameOf } from '../../../utils/order.ts'
import articleMetadata from '../element/article-metadata.ts'
import pageFiles from '../element/page-files.ts'
import structuredData from '../element/structured-data.ts'
import { hasAsset, MANIFEST } from '../../../site/mod.ts'
import type { View } from '../../../view/mod.ts'
import { PAGE } from '../../../vocabulary/mod.ts'

export default function head(view: View) {
  // Defaults
  const { page, site, text, types } = view
  const isHome = page.url === '/'
  const isArticle = page.types.has(PAGE.Article)
  const siteTitle = text(site.title)
  const pageTitle = nameOf(page)
  const title = isHome || !pageTitle ? siteTitle : `${pageTitle} - ${siteTitle}`
  /* The homepage has those of the site that it doesn't have itself */
  const description = plainText(text(page.description) ?? (isHome ? text(site.description) : undefined) ?? '')
  const image = page.image ?? (isHome ? site.image : undefined)
  const imageDescription = text((page.image ? page : site).imageDescription)
  const type = isArticle ? 'article' : 'website'
  const [, ...otherFiles] = pageFiles(view)
  /* Search engines show the current version, rather than an earlier one */
  const canonical = (page.versionOf ?? page).value
  const locale = page.languageTag?.replace('-', '_')

  // Template
  return html`<head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="${description}" />
    ${optional`<meta name="theme-color" content="${site.themeColor}">`}

    <link rel="canonical" href="${canonical}">
    ${site.favicon && html`<link rel="icon"${attributes({ type: site.favicon.format?.mediaType, href: site.local(site.favicon.value) })}>`}
    ${optional`<link rel="apple-touch-icon" sizes="180x180" href="${site.touchIcon && site.local(site.touchIcon.value)}">`}
    ${hasAsset(site, MANIFEST) && html`<link rel="manifest" href="${MANIFEST}">`}

    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    ${optional`<meta property="og:image" content="${image?.value}" />`}
    ${image && optional`<meta property="og:image:alt" content="${imageDescription}" />`}
    <meta property="og:url" content="${page.value}" />
    <meta property="og:type" content="${type}" />
    <meta property="og:site_name" content="${siteTitle}" />
    ${optional`<meta property="og:locale" content="${locale}" />`}
    ${isArticle && articleMetadata(view)}

    ${optional`<link type="application/atom+xml" rel="alternate" href="${site.feed?.value}" title="${siteTitle}" />`}
    ${otherFiles.map((file) => html`<link type="${file.mediaType}" rel="alternate" href="${site.absolute(file.url)}" />`)}

    ${[...site.stylesheets].map(({ value }) => html`<link rel="stylesheet" href="${site.local(value)}" />`)}
    ${(types.of(page)?.stylesheets ?? []).map((url) => html`<link rel="stylesheet" href="${url}" />`)}
    <link href="/pagefind/pagefind-component-ui.css" rel="stylesheet" media="print" onload="this.media='all'">

    ${structuredData(view)}
  </head>`
}
