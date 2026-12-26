/* The content of the page that lists the articles: every page of type Article,
   newest first, then those without a date. */
import { formatDay } from '../../utils/date.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import byline from '../element/byline.ts'
import tags from '../element/tags.ts'
import time from '../element/time.ts'

/* Unless the site has its own page for that collection */
export const ARTICLES = {
  type: 'CollectionPage',
  url: '/articles',
  title: 'Articles',
  collection: 'article',
} satisfies IPage

export default function articles(site: ISite, page: IPage) {
  if (site.articles.length === 0) return html`<p>No articles yet.</p>`
  /* Filtered by the tag in the address, and split into pages of pageSize, by
     component/page-list.ts */
  return html`<page-list singular="article" plural="articles"${attributes({ 'page-size': page.pageSize })}>
    <ol class="article-list">
      ${site.articles.map((article) => articleItem(site, page, article))}
    </ol>
  </page-list>`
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
