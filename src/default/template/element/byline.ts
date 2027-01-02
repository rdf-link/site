/* The byline of a page in a list: its authors, then other parts, such as its
   date. Left out when it has none. */
import type { Page } from '../../../object/page/mod.ts'
import { join, optional, type IHtmlValue } from '../../../utils/markup.ts'
import { authorsOf } from '../../../utils/order.ts'
import { link, type View } from '../../../view/mod.ts'

export default function byline(page: Page, view: View, ...parts: IHtmlValue[]) {
  // Defaults
  const authors = join(authorsOf(page).map((author) => link(author, view, { attributes: { rel: 'author' } })), ', ')
  const content = join([optional`By ${authors}`, ...parts], ' · ')

  // Template
  return optional`<p class="byline">${content}</p>`
}
