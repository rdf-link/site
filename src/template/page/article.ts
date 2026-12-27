/* The content of a page of type Article: what is about it, such as its author
   and tags, then its Markdown. */
import { html } from '../../utils/markup.ts'
import colophon from '../element/colophon.ts'
import type { View } from '../view.ts'

export default function article(view: View) {
  return html`
    ${colophon(view)}
    ${view.content}`
}
