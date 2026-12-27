/* The content of a page of type CollectionPage: its Markdown, then every member of the
   collection, or series, that it names. Articles, authors and series have
   templates of their own, in default, and others those of element/member.ts.
   With a pageSize, component/page-list.ts splits them into pages. */
import type { CollectionPage } from '@rdf-link/object/page'
import { attributes, html, type IHtmlValue } from '../../utils/markup.ts'
import articles from '../default/articles.ts'
import authors from '../default/authors.ts'
import series from '../default/series.ts'
import { memberList } from '../element/list.ts'
import type { View } from '../view.ts'

/* By the type of the members */
const TEMPLATES: Record<string, (view: View) => IHtmlValue> = { Author: authors, PageSeries: series }

export default function collection(view: View) {
  // Defaults
  const { collection: shown, pageSize } = view.page as CollectionPage
  /* Checked to have one */
  const { type = '' } = view.site.kindOf(shown!)

  // Template
  return html`${view.content}
    ${type === 'Article' ? articles(view) : paged(TEMPLATES[type]?.(view) ?? memberList(shown!, view), pageSize)}`
}

/* That of articles is in a <page-list> already, for their tags */
const paged = (content: IHtmlValue, pageSize: number | undefined) =>
  (pageSize ? html`<page-list${attributes({ 'page-size': pageSize })}>${content}</page-list>` : content)
