/* The content of the page that lists the articles: every page of type Article,
   newest first, then those without a date. */
import type { CollectionPage, Page } from '@rdf-link/object/page'
import { formatDay } from '../../utils/date.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { tagsOf } from '../../utils/order.ts'
import byline from '../element/byline.ts'
import link from '../element/link.ts'
import tags from '../element/tags.ts'
import time from '../element/time.ts'
import type { View } from '../view.ts'

export default function articles(view: View) {
  // Defaults
  /* Only shown on the page of this collection */
  const { collection, pageSize } = view.page as CollectionPage
  const members = view.types.members(collection!)
  if (members.length === 0) return html`<p>No articles yet.</p>`

  // Template
  /* Filtered by the tag in the address, and split into pages of pageSize, by
     component/page-list.ts */
  return html`<page-list singular="article" plural="articles"${attributes({ 'page-size': pageSize })}>
    <ol class="article-list">
      ${members.map((article) => articleItem(article, view))}
    </ol>
  </page-list>`
}

function articleItem(article: Page, view: View) {
  // Defaults
  const names = tagsOf(article)
  const published = article.dateIssued && time(article.dateIssued, formatDay)

  // Template
  return html`<li data-tags="${JSON.stringify(names)}">
    <article>
      <h2>${link(article, view)}</h2>
      ${byline(article, view, published)}
      ${optional`<p>${view.text(article.description)}</p>`}
      ${tags(names, view.page.url)}
    </article>
  </li>`
}
