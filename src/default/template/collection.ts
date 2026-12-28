/* The content of a collection page: its Markdown, then every member of the collection, or series, that
   it names, with the list template of their type in site.yml, or else as a list. */
import type { Collection, CollectionPage, Page } from '@rdf-link/object/page'
import { html } from '../../utils/markup.ts'
import type { View } from '../../view/mod.ts'
import paged from './element/paged.ts'
import { memberList } from './list.ts'

export default function collection(page: Page, view: View) {
  // Defaults
  /* The shapes check that it has one, which can be a series */
  const shown = view.types.object<Collection>((page as CollectionPage).collection!)
  const template = view.types.memberTypeOf(shown)?.list

  // Template
  return html`${view.content}
    ${template ? view.render(template, page) : paged(memberList(shown, view), page)}`
}
