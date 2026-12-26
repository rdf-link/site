/* The content of the page that lists the authors: every author in
   data/author.yml, each with what they are the author of: articles, other pages,
   and contributions to pages. */
import { html, optional } from '../../utils/markup.ts'
import type { IAuthor, IAuthored, IPage, ISite } from '../../type/mod.ts'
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
  return site.authors.map(authorSection)
}

function authorSection(author: IAuthor) {
  // Defaults
  const pages = author.authorOf.filter(({ contribution }) => !contribution).map(({ page }) => page)
  const articles = pages.filter(({ type }) => type === 'Article')
  const others = pages.filter(({ type }) => type !== 'Article')
  const contributions = author.authorOf.filter(({ contribution }) => contribution)

  // Template
  return html`<section class="author" id="${author.id}" aria-labelledby="${author.id}-name">
    <div class="author-header">
      ${optional`<img class="author-image" src="${author.authorPicture}" alt="" width="96" height="96">`}
      <h2 id="${author.id}-name">${author.authorName}</h2>
    </div>
    ${author.authorBio}
    ${articles.length > 0 && html`<h3>Articles</h3>`}
    ${linkList(articles.map(datedLink))}
    ${others.length > 0 && html`<h3>Pages</h3>`}
    ${linkList(others.map(datedLink))}
    ${contributions.length > 0 && html`<h3>Contributions</h3>
    <ul>${contributions.map(contributionItem)}</ul>`}
  </section>`
}

function contributionItem({ page, contribution }: IAuthored) {
  // Template
  return html`<li><a href="${page.url}">${page.title ?? page.url}</a>: ${contribution?.description}</li>`
}
