/* The breadcrumb, on every page but the homepage: from the homepage to this
   page through its parent front matter, the addresses of the pages above it,
   highest first. At its end is the button that bookmarks the page, in
   component/page-bookmark.ts, but for the bookmarks and 404 pages.
   Styled in page-breadcrumb.css. */
import { attributes, html, optional } from '../../utils/markup.ts'
import references from '../../utils/references.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import { BOOKMARKS_PAGE } from '../defaults/bookmarks.ts'

export default function pageBreadcrumb(site: ISite, page: IPage) {
  // No breadcrumb on homepage
  if (page.url === '/') return null

  // Defaults
  const items = [{ title: 'Home', url: '/' }, ...references(site, page.parent)]
  const canBookmark = page !== site.notFoundPage && page.url !== BOOKMARKS_PAGE.url

  // Template
  return html`<nav class="page-breadcrumb" aria-label="Breadcrumb">
        <ol>
          ${items.map(({ title, url }) => html`<li><a href="${url}">${title}</a><span class="separator" aria-hidden="true">/</span></li>`)}
          ${optional`<li><span aria-current="page">${page.title}</span></li>`}
        </ol>
        ${canBookmark && html`<page-bookmark${attributes({ url: page.url, name: page.title ?? page.url })}></page-bookmark>`}
      </nav>`
}
