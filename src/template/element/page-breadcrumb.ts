/* The breadcrumb, on every page but the homepage: from the homepage to this
   page through its parent front matter, the addresses of the pages above it,
   highest first. At its end is the button that bookmarks the page, in
   component/page-bookmark.ts, but for the bookmarks and 404 pages.
   Styled in page-breadcrumb.css. */
import type { Page } from '@rdf-link/object/page'
import { BOOKMARKS_PAGE } from '../../content/mod.ts'
import type { Website } from '../../object/mod.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import { isSame } from '../../utils/same.ts'
import { linkTo } from './link-list.ts'

export default function pageBreadcrumb(site: Website, page: Page) {
  // No breadcrumb on homepage
  if (page.url === '/') return null

  // Defaults
  const title = titleOf(page)
  const items = [{ title: 'Home', url: '/' }, ...(page.parents ?? []).map((parent) => linkTo(site, parent))]
  const canBookmark = !isSame(site.notFoundPage, page) && page.url !== BOOKMARKS_PAGE.url

  // Template
  return html`<nav class="page-breadcrumb" aria-label="Breadcrumb">
        <ol>
          ${items.map(({ title, url }) => html`<li><a href="${url}">${title}</a><span class="separator" aria-hidden="true">/</span></li>`)}
          ${optional`<li><span aria-current="page">${title}</span></li>`}
        </ol>
        ${canBookmark && html`<page-bookmark${attributes({ url: page.url, name: title ?? page.url })}></page-bookmark>`}
      </nav>`
}
