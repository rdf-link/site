/* The name of an author, linked to their place on the page that lists authors,
   when there is one. */
import { html } from '../../utils/markup.ts'
import type { IAuthor, IHtmlValue } from '../../type/mod.ts'

export default function authorLink({ authorName, url }: IAuthor): IHtmlValue {
  // Template
  return url ? html`<a href="${url}" rel="author">${authorName}</a>` : authorName
}
