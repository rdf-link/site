/* The content of an article: what is about it, such as its author and tags, then its Markdown. */
import type { Page } from '../../object/page/mod.ts'
import { html } from '../../utils/markup.ts'
import colophon from './element/colophon.ts'
import type { View } from '../../view/mod.ts'

export default function article(_page: Page, view: View) {
  return html`
    ${colophon(view)}
    ${view.content}`
}
