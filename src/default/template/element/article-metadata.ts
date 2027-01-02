/* The Open Graph properties of a page of type Article, for link previews: its
   dates, its authors, or else the site's, as the addresses of their places on the
   page that lists authors, and its tags. In the head: what readers see is in
   colophon.ts. */
import { placeOf } from '../../../site/mod.ts'
import { html, optional } from '../../../utils/markup.ts'
import { authorsOf, tagsOf } from '../../../utils/order.ts'
import type { View } from '../../../view/mod.ts'

export default function articleMetadata({ page, site }: View) {
  // Defaults
  const authors = authorsOf(page.authors.size > 0 ? page : site).filter((author) => placeOf(author, site))

  // Template
  return html`
    ${optional`<meta property="article:published_time" content="${page.dateIssued?.text}" />`}
    ${optional`<meta property="article:modified_time" content="${page.dateModified?.text}" />`}
    ${authors.map((author) => html`<meta property="article:author" content="${site.absolute(placeOf(author, site)!)}" />`)}
    ${tagsOf(page).map(({ name }) => html`<meta property="article:tag" content="${name}" />`)}`
}
