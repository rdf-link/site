/* The content of a collection page: its Markdown, then every member of the collection, or series, that
   it names. Articles, authors and series have parts of their own, and others those of
   element/member.ts. With a pageSize, component/page-list.ts splits them into pages. */
import type { Collection, CollectionPage, Page } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import { attributes, html, type IHtmlValue } from '../utils/markup.ts'
import articles from './element/articles.ts'
import authors from './element/authors.ts'
import series from './element/series.ts'
import { memberList } from './list.ts'
import type { View } from './view.ts'

/* By the type of the members */
const PARTS: Record<string, (view: View) => IHtmlValue> = { [PAGE.Author]: authors, [PAGE.PageSeries]: series }

export default function collection(page: Page, view: View) {
  // Defaults
  const { collection: found, pageSize } = page as CollectionPage
  /* The shapes check that it has one, which can be a series */
  const shown = view.types.object<Collection>(found!)
  const { type = '' } = view.types.kindOf(shown)

  // Template
  return html`${view.content}
    ${type === PAGE.Article ? articles(view) : paged(PARTS[type]?.(view) ?? memberList(shown, view), pageSize)}`
}

/* That of articles is in a <page-list> already, for their tags */
const paged = (content: IHtmlValue, pageSize: number | undefined) =>
  (pageSize ? html`<page-list${attributes({ 'page-size': pageSize })}>${content}</page-list>` : content)
