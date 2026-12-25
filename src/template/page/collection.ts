/* The content of a page of type Collection: every member of the class in its
   memberType, listed as on the default page for that class. */
import { html } from '../../utils/markup.ts'
import type { IHtmlValue, IPage, ISite } from '../../type/mod.ts'
import articles, { ARTICLES } from '../defaults/articles.ts'
import authors, { AUTHORS } from '../defaults/authors.ts'
import series, { SERIES } from '../defaults/series.ts'

/* The collections that every site has, by their names in
   data/page-collection.yml */
export const COLLECTIONS: Record<string, IPage> = { article: ARTICLES, author: AUTHORS, 'page-series': SERIES }

const MEMBERS: Record<string, (site: ISite, page: IPage) => IHtmlValue> = { Article: articles, Author: authors, PageSeries: series }

export default function collection(site: ISite, page: IPage) {
  const members = MEMBERS[String(page.memberType)]
  if (!members) throw new Error(`The collection ${page.url} has an unknown memberType: ${page.memberType}`)
  return html`${members(site, page)}`
}
