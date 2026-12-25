/* The Open Graph properties of a page of type Article, for link previews: its
   dates, its author, or else the site's, as the address of their place on the
   page that lists authors, and its tags. In the head: what readers see is in
   colophon.ts. */
import { html, optional } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import { absoluteUrl } from '../../utils/url.ts'
import type { IPage, ISite } from '../../type/mod.ts'

export default function articleMetadata(site: ISite, page: IPage) {
  // Defaults
  const author = site.findAuthor(page.author ?? site.author)
  const authorUrl = absoluteUrl(site.url, author?.url)
  const tags = list(page.tag)

  // Template
  return html`
    ${optional`<meta property="article:published_time" content="${page.dateIssued}" />`}
    ${optional`<meta property="article:modified_time" content="${page.dateModified}" />`}
    ${optional`<meta property="article:author" content="${authorUrl}" />`}
    ${tags.map((tag) => html`<meta property="article:tag" content="${tag}" />`)}`
}
