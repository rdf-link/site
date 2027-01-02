/* The content of a page: its Markdown, then the properties that its type declares, if it is one of the
   site's own. */
import type { Page } from '../../object/page/mod.ts'
import { html } from '../../utils/markup.ts'
import { properties } from './element/entry.ts'
import type { View } from '../../view/mod.ts'

export default function page(item: Page, view: View) {
  return html`${view.content}
    ${properties(item, view)}`
}
