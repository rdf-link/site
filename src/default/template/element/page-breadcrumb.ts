/* The breadcrumb, on every page but the homepage: from the homepage, by the reference home, to
   this page through its breadcrumb front matter: the pages, or references, that it has as the way to it,
   in order. At its end is the button that bookmarks the page, in
   asset/js/page-bookmark.ts, but for one that lists the bookmarks, or that is shown for what isn't there.
   Styled in page-breadcrumb.css. */
import { linkedBy } from '../../../site/mod.ts'
import { attributes, html, optional } from '../../../utils/markup.ts'
import { titleOf } from '../../../utils/order.ts'
import { isSame } from '../../../utils/thing.ts'
import { link, type View } from '../../../view/mod.ts'

export default function pageBreadcrumb(view: View) {
  const { page, site } = view
  // No breadcrumb on homepage
  if (page.url === '/') return null

  // Defaults
  const title = titleOf(page)
  const home = linkedBy('link:home', site) ?? site.page('/')
  const items = [...(home ? [home] : []), ...page.breadcrumb ?? []]
  const canBookmark = !isSame(site.notFoundPage, page) && !String(view.content ?? '').includes('<page-bookmark-list')

  // Template
  return html`<nav class="page-breadcrumb" aria-label="Breadcrumb">
        <ol>
          ${items.map((item) => html`<li>${link(item, view)}<span class="separator" aria-hidden="true">/</span></li>`)}
          ${optional`<li><span aria-current="page">${title}</span></li>`}
        </ol>
        ${canBookmark && html`<page-bookmark${attributes({ url: page.url, name: title ?? page.url })}></page-bookmark>`}
      </nav>`
}
