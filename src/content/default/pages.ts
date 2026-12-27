/* The pages that every site has, with their properties. Those of the feed and
   robots.txt are in config/config.yml, as a site can set them in its config.yml. */
import type { IPageData } from '../../type/mod.ts'

/* The templates that any page can name, besides the site's own, which come first. They are in
   template/default */
export const DEFAULT_TEMPLATES = ['bookmarks', 'home', 'not-found'] as const
export type DefaultTemplate = typeof DEFAULT_TEMPLATES[number]

type DefaultPage = IPageData & { template?: DefaultTemplate }

/* Its title is the site's. Search leaves it out, as it only repeats what other pages have.
   Any page with the address / replaces it */
export const HOME_PAGE = { type: 'Page', template: 'home', url: '/', inSearch: false } satisfies DefaultPage

/* For missing addresses. Servers look for it at 404.html. Any page with that address replaces it,
   and whichever it is, nothing lists it: see resolve.ts */
export const NOT_FOUND_PAGE = {
  type: 'Page',
  template: 'not-found',
  url: '/404',
  title: 'Page not found',
  format: 'html',
  description: 'There is no page at this address. It may have moved, or the link may be wrong.',
  /* Links that every site has, wherever these pages are */
  related: ['home', 'articles'],
} satisfies DefaultPage

export const BOOKMARKS_PAGE = {
  type: 'Page',
  template: 'bookmarks',
  url: '/bookmarks',
  title: 'Bookmarks',
  description: 'Bookmarking uses local storage so it only works in the current browser.',
  /* Its list is only known to the reader's browser */
  format: 'html',
  inSearch: false,
  inSitemap: false,
} satisfies DefaultPage

/* Each unless the site has its own page for that collection */
export const ARTICLES = { type: 'CollectionPage', url: '/articles', title: 'Articles', collection: 'article' } satisfies IPageData
export const AUTHORS = { type: 'CollectionPage', url: '/authors', title: 'Authors', collection: 'author' } satisfies IPageData
export const SERIES = { type: 'CollectionPage', url: '/series', title: 'Series', collection: 'page-series' } satisfies IPageData
