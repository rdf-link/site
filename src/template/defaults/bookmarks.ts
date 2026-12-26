/* The content of the page that lists the pages a reader has bookmarked: its
   description, then the list, which component/page-bookmark.ts fills in with
   those of the site's pages that the browser has saved. Every site has one,
   with the properties below. */
import { attributes, html, optional } from '../../utils/markup.ts'
import type { IBookmarkPage, IPage, ISite } from '../../type/mod.ts'

export const BOOKMARKS_PAGE = {
  type: 'Page',
  url: '/bookmarks',
  title: 'Bookmarks',
  description: 'Bookmarking uses local storage so it only works in the current browser.',
  /* Its list is only known to the reader's browser */
  format: 'html',
  inSearch: false,
  inSitemap: false,
} satisfies IPage

export default function bookmarks(site: ISite, page: IPage) {
  // Defaults
  const pages = site.pages.filter((other) => ![page, site.feed, site.notFoundPage, site.robots].includes(other))
    .map(({ url, title, type, dateIssued }): IBookmarkPage => ({ url, name: title ?? url, type, date: dateIssued }))

  // Template
  return html`
    ${optional`<p>${page.description}</p>`}
    <page-bookmark-list${attributes({ pages })}><p>Bookmarks need JavaScript.</p></page-bookmark-list>`
}
