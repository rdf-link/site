/* The template bookmarks, of the page that lists the pages a reader has bookmarked: its
   description and Markdown, then the list, which component/page-bookmark.ts fills in with
   those of the site's pages that the browser has saved. Every site has one,
   with the properties in content/default/pages.ts. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { textIn } from '../../utils/language.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import { isSame } from '../../utils/same.ts'
import type { IBookmarkPage } from '../../type/mod.ts'

export default function bookmarks(site: Website, page: Page) {
  // Defaults
  const pages = [...site.pages].filter((other) => !isSame(other, page)).map((other): IBookmarkPage =>
    ({ url: other.url!, name: titleOf(other) ?? other.url!, type: site.typeOf(other), date: other.dateIssued?.text }))

  // Template
  return html`
    ${optional`<p>${textIn(page.description, page.languageTag)}</p>`}
    ${site.contentOf(page)}
    <page-bookmark-list${attributes({ pages })}><p>Bookmarks need JavaScript.</p></page-bookmark-list>`
}
