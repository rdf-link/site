/* The content of a page: its Markdown, then the properties that its type declares, if it is one of the
   site's own. */
import type { Page } from '@rdf-link/object/page'
import { html } from '../utils/markup.ts'
import { properties } from './element/entry.ts'
import type { View } from './view.ts'

export default function page(item: Page, view: View) {
  const type = view.types.of(item)
  return html`${view.content}
    ${type && properties(item, type, view)}`
}
