/* The byline of a page in a list: its authors, then other parts, such as its
   date. Left out when it has none. */
import authorsNamed from '../../utils/authors.ts'
import { join, optional } from '../../utils/markup.ts'
import type { IHtmlValue, IPage, ISite } from '../../type/mod.ts'
import authorLink from './author-link.ts'

export default function byline(site: ISite, page: IPage, ...parts: IHtmlValue[]) {
  // Defaults
  const authors = join(authorsNamed(site, page.author).map(authorLink), ', ')
  const content = join([optional`By ${authors}`, ...parts], ' · ')

  // Template
  return optional`<p class="byline">${content}</p>`
}
