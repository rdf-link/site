/* The content of the page shown for a missing address: its description, then
   links to the pages its related property names. Every site has one, with the
   properties below, which notFoundPage in config.md can replace, or leave empty
   to turn off, and add to with any other property of a page. */
import { html, optional } from '../../utils/markup.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import linkList from '../element/link-list.ts'
import references from '../../utils/references.ts'

/* The defaults of notFoundPage in config.md. Servers look for it at 404.html */
export const NOT_FOUND_PAGE = {
  type: 'Page',
  url: '/404',
  title: 'Page not found',
  description: 'There is no page at this address. It may have moved, or the link may be wrong.',
  related: ['/'],
  inSearch: false,
  inSitemap: false,
} satisfies IPage

export default function notFound(site: ISite, page: IPage) {
  // Defaults
  const related = references(site, page.related)

  // Template
  return html`
    ${optional`<p>${page.description}</p>`}
    ${linkList(related)}`
}
