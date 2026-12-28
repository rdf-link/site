/* The breadcrumb, on every page but the homepage: from the homepage, by the reference home, to
   this page through its breadcrumb front matter: the pages, or references, that it has as the way to it,
   in order. At its end is the button that bookmarks the page, in
   component/page-bookmark.ts, but for the bookmarks and 404 pages.
   Styled in page-breadcrumb.css. */
import { linkedBy } from '../../site/mod.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import { isSame } from '../../utils/thing.ts'
import type { View } from '../view.ts'
import link from './link.ts'

export default function pageBreadcrumb(view: View) {
  const { page, site } = view
  // No breadcrumb on homepage
  if (page.url === '/') return null

  // Defaults
  const title = titleOf(page)
  const home = linkedBy('link:home', site) ?? site.page('/')
  const items = [...(home ? [home] : []), ...page.breadcrumb ?? []]
  const canBookmark = !isSame(site.notFoundPage, page) && page.url !== '/bookmarks'

  // Template
  return html`<nav class="page-breadcrumb" aria-label="Breadcrumb">
        <ol>
          ${items.map((item) => html`<li>${link(item, view)}<span class="separator" aria-hidden="true">/</span></li>`)}
          ${optional`<li><span aria-current="page">${title}</span></li>`}
        </ol>
        ${canBookmark && html`<page-bookmark${attributes({ url: page.url, name: title ?? page.url })}></page-bookmark>`}
      </nav>`
}
