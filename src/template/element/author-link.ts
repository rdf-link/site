/* The name of a page's author, linked to their place on the page that lists
   authors, when there is one. Left out when the page has no author. */
import { html } from '../../utils/markup.ts'
import type { IPage, ISite } from '../../type/mod.ts'

export default function authorLink(site: ISite, page: IPage) {
  // Defaults
  const author = site.findAuthor(page.author)
  const name = author?.authorName ?? page.author

  // Template
  return author?.url ? html`<a href="${author.url}" rel="author">${name}</a>` : name
}
