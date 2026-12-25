/* The content of the page that lists the articles: every page of type Article,
   newest first, then those without a date. */
import { formatDay } from '../../utils/date.ts'
import { html, optional } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import byline from '../element/byline.ts'
import tags from '../element/tags.ts'
import time from '../element/time.ts'

/* The defaults of its entry in data/page-collection.yml */
export const ARTICLES = {
  type: 'Collection',
  url: '/articles',
  title: 'Articles',
  memberType: 'Article',
} satisfies IPage

export default function articles(site: ISite, page: IPage) {
  if (site.articles.length === 0) return html`<p>No articles yet.</p>`
  /* Filtered by the tag in the address, by component/page-tag-filter.ts */
  return html`<page-tag-filter singular="article" plural="articles">
    <ol class="article-list">
      ${site.articles.map((article) => articleItem(site, page, article))}
    </ol>
  </page-tag-filter>`
}

function articleItem(site: ISite, page: IPage, article: IPage) {
  // Defaults
  const names = list(article.tag)
  const published = article.dateIssued && time(article.dateIssued, formatDay)

  // Template
  return html`<li data-tags="${JSON.stringify(names)}">
    <article>
      <h2><a href="${article.url}">${article.title}</a></h2>
      ${byline(site, article, published)}
      ${optional`<p>${article.description}</p>`}
      ${tags(names, page.url)}
    </article>
  </li>`
}
