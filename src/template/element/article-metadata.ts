/* The Open Graph properties of a page of type Article, for link previews: its
   dates, its authors, or else the site's, as the addresses of their places on the
   page that lists authors, and its tags. In the head: what readers see is in
   colophon.ts. */
import authorsNamed from '../../utils/authors.ts'
import { html, optional } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import { absoluteUrl } from '../../utils/url.ts'
import type { IPage, ISite } from '../../type/mod.ts'

export default function articleMetadata(site: ISite, page: IPage) {
  // Defaults
  const authorUrls = authorsNamed(site, page.author ?? site.author).map(({ url }) => absoluteUrl(site.url, url))
  const tags = list(page.tag)

  // Template
  return html`
    ${optional`<meta property="article:published_time" content="${page.dateIssued}" />`}
    ${optional`<meta property="article:modified_time" content="${page.dateModified}" />`}
    ${authorUrls.map((url) => optional`<meta property="article:author" content="${url}" />`)}
    ${tags.map((tag) => html`<meta property="article:tag" content="${tag}" />`)}`
}
