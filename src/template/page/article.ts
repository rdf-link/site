/* The content of a page of type Article: what is about it, such as its author
   and tags, then its Markdown. */
import { html } from '../../utils/markup.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import colophon from '../element/colophon.ts'

export default function article(site: ISite, page: IPage) {
  return html`
    ${colophon(site, page)}
    ${page.content}`
}
