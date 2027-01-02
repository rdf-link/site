/* The content of the page that lists the articles: every page of type Article,
   newest first, then those without a date. */
import type { CollectionPage, Page } from '../../object/page/mod.ts'
import { formatDay } from '../../utils/date.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { tagsOf } from '../../utils/order.ts'
import byline from './element/byline.ts'
import tags from './element/tags.ts'
import { link, time, type View } from '../../view/mod.ts'

export default function articles(page: Page, view: View) {
  // Defaults
  /* Only shown on the page of this collection */
  const { collection, pageSize } = page as CollectionPage
  const members = view.types.members(collection!)
  if (members.length === 0) return html`<p>No articles yet.</p>`

  // Template
  /* Filtered by the tag in the address, and split into pages of pageSize, by
     asset/js/page-list.ts */
  return html`<page-list singular="article" plural="articles"${attributes({ 'page-size': pageSize })}>
    <ol class="article-list">
      ${members.map((article) => articleItem(article, view))}
    </ol>
  </page-list>`
}

function articleItem(article: Page, view: View) {
  // Defaults
  const names = tagsOf(article, view.page.languageTag)
  const published = article.dateIssued && time(article.dateIssued, formatDay)

  // Template
  return html`<li data-tags="${JSON.stringify(Object.fromEntries(names.map(({ identifier, name }) => [identifier, name])))}">
    <article>
      <h2>${link(article, view)}</h2>
      ${byline(article, view, published)}
      ${optional`<p>${view.text(article.description)}</p>`}
      ${tags(names, view.page.url)}
    </article>
  </li>`
}
