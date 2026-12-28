/* The byline of a page in a list: its authors, then other parts, such as its
   date. Left out when it has none. */
import type { Page } from '@rdf-link/object/page'
import { join, optional, type IHtmlValue } from '../../utils/markup.ts'
import { authorsOf } from '../../utils/order.ts'
import type { View } from '../view.ts'
import link from './link.ts'

export default function byline(page: Page, view: View, ...parts: IHtmlValue[]) {
  // Defaults
  const authors = join(authorsOf(page).map((author) => link(author, view, { attributes: { rel: 'author' } })), ', ')
  const content = join([optional`By ${authors}`, ...parts], ' · ')

  // Template
  return optional`<p class="byline">${content}</p>`
}
