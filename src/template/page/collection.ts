/* The content of a page of type CollectionPage: its Markdown, then every member of the
   collection, or series, that it names. Articles, authors and series have
   templates of their own, in default, and others those of element/list.ts.
   With a pageSize, component/page-list.ts splits them into pages. */
import type { CollectionPage, Page } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import type { Website } from '../../object/mod.ts'
import { attributes, html } from '../../utils/markup.ts'
import type { IHtmlValue } from '../../type/mod.ts'
import articles from '../default/articles.ts'
import authors from '../default/authors.ts'
import series from '../default/series.ts'
import { memberList } from '../element/list.ts'

/* By the class of the members. That of articles is in a <page-list> already, for their tags */
const TEMPLATES: Record<string, (site: Website, page: CollectionPage) => IHtmlValue> = {
  [PAGE.Article]: articles,
  [PAGE.Author]: (site, page) => paged(page, authors(site)),
  [PAGE.PageSeries]: (site, page) => paged(page, series(site)),
}

const paged = (page: CollectionPage, content: IHtmlValue) => (page.pageSize
  ? html`<page-list${attributes({ 'page-size': page.pageSize })}>${content}</page-list>` : content)

export default function collection(site: Website, item: Page) {
  const page = item as CollectionPage
  /* Checked to have one */
  const shown = page.collection!

  // Defaults
  const template = TEMPLATES[site.memberTypeOf(shown) ?? '']

  // Template
  return html`${site.contentOf(page)}
    ${template ? template(site, page) : paged(page, memberList(site, page, shown))}`
}
