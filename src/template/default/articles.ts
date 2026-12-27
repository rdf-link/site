/* The content of the page that lists the articles: every page of type Article,
   newest first, then those without a date. */
import type { CollectionPage, Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { formatDay } from '../../utils/date.ts'
import { textIn } from '../../utils/language.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import byline from '../element/byline.ts'
import tags, { tagsOf } from '../element/tags.ts'
import time from '../element/time.ts'

export default function articles(site: Website, page: CollectionPage) {
  // Defaults
  const { articles: members } = site
  if (members.length === 0) return html`<p>No articles yet.</p>`

  // Template
  /* Filtered by the tag in the address, and split into pages of pageSize, by
     component/page-list.ts */
  return html`<page-list singular="article" plural="articles"${attributes({ 'page-size': page.pageSize })}>
    <ol class="article-list">
      ${members.map((article) => articleItem(site, page, article))}
    </ol>
  </page-list>`
}

function articleItem(site: Website, page: Page, article: Page) {
  // Defaults
  const names = tagsOf(article)
  const published = article.dateIssued && time(article.dateIssued, formatDay)

  // Template
  return html`<li data-tags="${JSON.stringify(names)}">
    <article>
      <h2><a href="${article.url}">${titleOf(article)}</a></h2>
      ${byline(site, article, published)}
      ${optional`<p>${textIn(article.description, article.languageTag)}</p>`}
      ${tags(names, page.url)}
    </article>
  </li>`
}
