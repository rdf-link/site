/* The content of the homepage of a site without its own: its description, or
   else the site's, then the first articles, series and documentation. Any page
   with the address / replaces it. */
import { html, optional } from '../../utils/markup.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import list, { itemsOf } from '../element/list.ts'

/* Its title is the site's. Search leaves it out, as it only repeats what other
   pages have */
export const HOME_PAGE = {
  type: 'Page',
  url: '/',
  inSearch: false,
} satisfies IPage

/* The collections it shows, and how many members of each */
const LISTS = [
  { name: 'article', limit: 5, title: 'Latest articles' },
  { name: 'page-series', limit: 2 },
  { name: 'documentation', limit: 3 },
]

export default function home(site: ISite, page: IPage) {
  return html`
    ${optional`<p>${page.description ?? site.description}</p>`}
    ${LISTS.map(({ title, ...reference }) => {
      const collection = site.collection(reference.name)
      return collection && itemsOf(site, page, collection).length > 0 && html`<h2>${title ?? collection.title}</h2>
    ${list(site, page, reference)}`
    })}`
}
