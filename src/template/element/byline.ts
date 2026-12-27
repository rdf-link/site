/* The byline of a page in a list: its authors, then other parts, such as its
   date. Left out when it has none. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { join, optional } from '../../utils/markup.ts'
import { byName } from '../../utils/order.ts'
import type { IHtmlValue } from '../../type/mod.ts'
import authorLink from './author-link.ts'

export default function byline(site: Website, page: Page, ...parts: IHtmlValue[]) {
  // Defaults
  const authors = join([...page.authors].sort(byName).map((author) => authorLink(site, author)), ', ')
  const content = join([optional`By ${authors}`, ...parts], ' · ')

  // Template
  return optional`<p class="byline">${content}</p>`
}
