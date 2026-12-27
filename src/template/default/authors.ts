/* The content of the page that lists the authors: every author in
   data/author.yml, each with what they are the author of: articles, other pages,
   and contributions to pages. */
import type { Author, Page, PageContribution } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import { html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import linkList, { datedLink } from '../element/link-list.ts'
import type { View } from '../view.ts'

export default function authors(view: View) {
  // Defaults
  const { site } = view
  /* Only shown on the page of this collection */
  const members = site.members<Author>(site.collection('author')!)
  if (members.length === 0) return html`<p>No authors yet.</p>`

  // Template
  return members.map((author) => authorSection(author, view))
}

function authorSection(author: Author, view: View) {
  // Defaults
  const { renderMarkdown, raw, site } = view
  const bio = site.markdownOf(author)
  const id = site.nameOf(author)
  const { written, contributed } = site.pagesBy(author)
  const articles = written.filter((page) => page.types.has(PAGE.Article))
  const others = written.filter((page) => !page.types.has(PAGE.Article))
  const contributions = contributed.flatMap(({ page, contributions: own }) => own.map((contribution) => contributionItem(contribution, page, view)))
  const picture = author.picture && site.local(author.picture.value)

  // Template
  return html`<section class="author" id="${id}" aria-labelledby="${id}-name">
    <div class="author-header">
      ${optional`<img class="author-image" src="${picture}" alt="" width="96" height="96">`}
      <h2 id="${id}-name">${author.name}</h2>
    </div>
    ${bio && raw(renderMarkdown(bio))}
    ${articles.length > 0 && html`<h3>Articles</h3>`}
    ${linkList(articles.map((page) => datedLink(page, site)))}
    ${others.length > 0 && html`<h3>Pages</h3>`}
    ${linkList(others.map((page) => datedLink(page, site)))}
    ${contributions.length > 0 && html`<h3>Contributions</h3>
    <ul>${contributions}</ul>`}
  </section>`
}

function contributionItem(contribution: PageContribution, page: Page, { text }: View) {
  // Template
  return html`<li><a href="${page.url}">${titleOf(page) ?? page.url}</a>: ${text(contribution.description)}</li>`
}
