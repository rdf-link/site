/* The content of the page that lists the authors: every author in
   data/author.yml, each with what they are the author of: articles, other pages,
   and contributions to pages. */
import type { Author, Page, PageContribution } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import type { Website } from '../../object/mod.ts'
import { textIn } from '../../utils/language.ts'
import { html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import linkList, { datedLink } from '../element/link-list.ts'

export default function authors(site: Website) {
  // Defaults
  /* Only shown on the page of this collection */
  const members = site.members<Author>(site.collection('author')!)
  if (members.length === 0) return html`<p>No authors yet.</p>`

  // Template
  return members.map((author) => authorSection(site, author))
}

function authorSection(site: Website, author: Author) {
  // Defaults
  const id = site.nameOf(author)
  const { written, contributed } = site.pagesBy(author)
  const articles = written.filter((page) => page.types.has(PAGE.Article))
  const others = written.filter((page) => !page.types.has(PAGE.Article))
  const contributions = contributed.flatMap(({ page, contributions: own }) => own.map((contribution) => contributionItem(page, contribution)))
  const picture = author.picture && site.local(author.picture.value)

  // Template
  return html`<section class="author" id="${id}" aria-labelledby="${id}-name">
    <div class="author-header">
      ${optional`<img class="author-image" src="${picture}" alt="" width="96" height="96">`}
      <h2 id="${id}-name">${author.name}</h2>
    </div>
    ${site.contentOf(author)}
    ${articles.length > 0 && html`<h3>Articles</h3>`}
    ${linkList(articles.map(datedLink(site)))}
    ${others.length > 0 && html`<h3>Pages</h3>`}
    ${linkList(others.map(datedLink(site)))}
    ${contributions.length > 0 && html`<h3>Contributions</h3>
    <ul>${contributions}</ul>`}
  </section>`
}

function contributionItem(page: Page, contribution: PageContribution) {
  // Template
  return html`<li><a href="${page.url}">${titleOf(page) ?? page.url}</a>: ${textIn(contribution.description, page.languageTag)}</li>`
}
