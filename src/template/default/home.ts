/* The template home, which the default homepage has: its description, or else the site's, and
   its Markdown, then the first articles, series and documentation. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { textIn } from '../../utils/language.ts'
import { html, optional } from '../../utils/markup.ts'
import list, { itemsOf } from '../element/list.ts'

/* The collections it shows, and how many members of each */
const LISTS = [
  { name: 'article', limit: 5, title: 'Latest articles' },
  { name: 'page-series', limit: 2 },
  { name: 'documentation', limit: 3 },
]

export default function home(site: Website, page: Page) {
  return html`
    ${optional`<p>${textIn(page.description, page.languageTag) ?? textIn(site.description, page.languageTag)}</p>`}
    ${site.contentOf(page)}
    ${LISTS.map(({ title, ...reference }) => {
      const collection = site.collection(reference.name)
      return collection && itemsOf(site, page, collection).length > 0 && html`<h2>${title ?? textIn(collection.title, page.languageTag)}</h2>
    ${list(site, page, reference)}`
    })}`
}
