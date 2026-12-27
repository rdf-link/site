/* The name of an author, linked to their place on the page that lists authors,
   when there is one. */
import type { Author } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { html } from '../../utils/markup.ts'
import type { IHtmlValue } from '../../type/mod.ts'

export default function authorLink(site: Website, author: Author): IHtmlValue {
  // Defaults
  const url = site.placeOf(author)

  // Template
  return url ? html`<a href="${url}" rel="author">${author.name}</a>` : author.name
}
