/* The content of a page of type CollectionPage: its Markdown, then every member of the
   collection, or series, that it names. Articles, authors and series have
   templates of their own, in defaults, and others those of element/list.ts.
   With a pageSize, component/page-list.ts splits them into pages. */
import { attributes, html } from '../../utils/markup.ts'
import type { IHtmlValue, IPage, ISite } from '../../type/mod.ts'
import articles from '../defaults/articles.ts'
import authors from '../defaults/authors.ts'
import series from '../defaults/series.ts'
import { memberList } from '../element/list.ts'

/* By memberType. That of articles is in a <page-list> already, for their tags */
const TEMPLATES: Record<string, (site: ISite, page: IPage) => IHtmlValue> = {
  Article: articles,
  Author: (site, page) => paged(page, authors(site)),
  PageSeries: (site, page) => paged(page, series(site)),
}

const paged = (page: IPage, content: IHtmlValue) => (page.pageSize
  ? html`<page-list${attributes({ 'page-size': page.pageSize })}>${content}</page-list>` : content)

export default function collection(site: ISite, page: IPage) {
  /* Checked to be there */
  const shown = site.collection(String(page.collection))!

  // Defaults
  const template = 'memberType' in shown ? TEMPLATES[shown.memberType] : undefined

  // Template
  return html`${page.content}
    ${template ? template(site, page) : paged(page, memberList(site, page, shown))}`
}
