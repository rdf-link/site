/* The Open Graph properties of a page of type Article, for link previews: its
   dates, its authors, or else the site's, as the addresses of their places on the
   page that lists authors, and its tags. In the head: what readers see is in
   colophon.ts. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { html, optional } from '../../utils/markup.ts'
import { byName } from '../../utils/order.ts'
import { tagsOf } from './tags.ts'

export default function articleMetadata(site: Website, page: Page) {
  // Defaults
  const authors = [...(page.authors.size > 0 ? page.authors : site.authors)].sort(byName).filter((author) => site.placeOf(author))

  // Template
  return html`
    ${optional`<meta property="article:published_time" content="${page.dateIssued?.text}" />`}
    ${optional`<meta property="article:modified_time" content="${page.dateModified?.text}" />`}
    ${authors.map(({ value }) => html`<meta property="article:author" content="${value}" />`)}
    ${tagsOf(page).map((tag) => html`<meta property="article:tag" content="${tag}" />`)}`
}
