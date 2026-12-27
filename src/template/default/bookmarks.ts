/* The template bookmarks, of the page that lists the pages a reader has bookmarked: its
   description and Markdown, then the list, which component/page-bookmark.ts fills in with
   those of the site's pages that the browser has saved. Every site has one,
   with the properties in read/default/pages.ts. */
import { attributes, html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import { isSame } from '../../utils/same.ts'
import type { IBookmarkPage } from '../../utils/component.ts'
import type { View } from '../view.ts'

export default function bookmarks({ content, page, site, text }: View) {
  // Defaults
  const pages = [...site.pages].filter((other) => !isSame(other, page)).map((other): IBookmarkPage =>
    ({ url: other.url!, name: titleOf(other) ?? other.url!, type: site.typeOf(other), date: other.dateIssued?.text }))

  // Template
  return html`
    ${optional`<p>${text(page.description)}</p>`}
    ${content}
    <page-bookmark-list${attributes({ pages })}><p>Bookmarks need JavaScript.</p></page-bookmark-list>`
}
