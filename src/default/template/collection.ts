/* The content of a collection page: its Markdown, then every member of the collection, or series, that
   it names, with the list template of their type in site.yml, or else as a list. */
import type { Collection, CollectionPage, Page } from '../../object/page/mod.ts'
import { queryOf } from '../../site/mod.ts'
import { html } from '../../utils/markup.ts'
import type { View } from '../../view/mod.ts'
import paged from './element/paged.ts'
import queryList from './element/query-list.ts'
import typeFiles from './element/type-files.ts'
import { memberList } from './list.ts'

export default function collection(page: Page, view: View) {
  // Defaults
  /* The shapes check that it has one, which can be a series */
  const shown = view.types.object<Collection>((page as CollectionPage).collection!)
  const type = view.types.memberTypeOf(shown)
  const query = queryOf(shown)
  if (query) return html`${view.content}
    ${queryList(shown, query, view, { pageSize: (page as CollectionPage).pageSize })}`

  // Template
  return html`${view.content}
    ${typeFiles(type)}${type?.list ? view.render(type.list, page) : paged(memberList(shown, view), page)}`
}
