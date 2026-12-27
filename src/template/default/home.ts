/* The template home, which the default homepage has: its description, or else the site's, and
   its Markdown, then the first articles, series and documentation. */
import { html, optional } from '../../utils/markup.ts'
import type { View } from '../view.ts'

/* The collections it shows, and how many members of each */
const LISTS = [
  { name: 'article', limit: 5, title: 'Latest articles' },
  { name: 'page-series', limit: 2 },
  { name: 'documentation', limit: 3 },
]

export default function home({ content, list, page, site, text }: View) {
  // Defaults
  const lists = LISTS.flatMap(({ name, limit, title }) => {
    const collection = site.collection(name)
    return collection && site.members(collection).length > 0 ? [{ name, limit, title: title ?? text(collection.title) }] : []
  })

  // Template
  return html`
    ${optional`<p>${text(page.description) ?? text(site.description)}</p>`}
    ${content}
    ${lists.map(({ name, limit, title }) => html`<h2>${title}</h2>
    ${list(name, limit)}`)}`
}
