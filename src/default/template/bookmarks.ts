/* The list of the pages that a reader has bookmarked, as {{ bookmarks }} shows it in Markdown.
   asset/js/page-bookmark.ts fills it in with those of the site's pages that the browser
   has saved. */
import type { Page } from '../../object/page/mod.ts'
import { pagesOf } from '../../site/mod.ts'
import type { IBookmarkPage } from '../../utils/component.ts'
import { attributes, html } from '../../utils/markup.ts'
import { nameOf } from '../../utils/order.ts'
import { isSame } from '../../utils/thing.ts'
import { OFFLINE } from '../../utils/url.ts'
import type { View } from '../../view/mod.ts'

export default function bookmarks(_page: Page, { page, site, types }: View) {
  // Defaults
  const pages = pagesOf(site).filter((other) => !isSame(other, page) && other.url !== OFFLINE).map((other): IBookmarkPage =>
    ({ url: other.url!, name: nameOf(other) ?? other.url!, type: types.nameOf(other), date: other.dateIssued?.text }))

  // Template
  return html`<page-bookmark-list${attributes({ pages })}><p>Bookmarks need JavaScript.</p></page-bookmark-list>
`
}
