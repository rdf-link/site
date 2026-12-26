/* The content of the page that lists the authors: every author in
   data/author.yml, each with their articles. */
import { html, optional } from '../../utils/markup.ts'
import type { IAuthor, IPage, ISite } from '../../type/mod.ts'
import linkList, { datedLink } from '../element/link-list.ts'

/* Unless the site has its own page for that collection */
export const AUTHORS = {
  type: 'CollectionPage',
  url: '/authors',
  title: 'Authors',
  collection: 'author',
} satisfies IPage

export default function authors(site: ISite) {
  if (site.authors.length === 0) return html`<p>No authors yet.</p>`
  return site.authors.map((author) => authorSection(site, author))
}

function authorSection(site: ISite, author: IAuthor) {
  // Defaults
  const articles = site.articles.filter((article) => article.author === author.id)

  // Template
  return html`<section class="author" id="${author.id}" aria-labelledby="${author.id}-name">
    <div class="author-header">
      ${optional`<img class="author-image" src="${author.authorPicture}" alt="" width="96" height="96">`}
      <h2 id="${author.id}-name">${author.authorName}</h2>
    </div>
    ${author.authorBio}
    ${articles.length > 0 && html`<h3>Articles</h3>`}
    ${linkList(articles.map(datedLink))}
  </section>`
}
