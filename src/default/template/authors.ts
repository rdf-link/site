/* The content of the page that lists the authors: every author in
   data/author.yml, each with what they are the author of: articles, other pages,
   and contributions to pages. */
import type { Author, CollectionPage, Page, PageContribution } from '../../object/page/mod.ts'
import type { Site } from '../../object/site/mod.ts'
import { pagesOf } from '../../site/mod.ts'
import { html, optional } from '../../utils/markup.ts'
import { byDateIssued } from '../../utils/order.ts'
import { isSame } from '../../utils/thing.ts'
import linkList from './element/link-list.ts'
import paged from './element/paged.ts'
import { link, type View } from '../../view/mod.ts'
import { PAGE } from '../../vocabulary/mod.ts'

export default function authors(page: Page, view: View) {
  // Defaults
  /* Only shown on the page of this collection */
  const members = view.types.members<Author>((page as CollectionPage).collection!)
  if (members.length === 0) return html`<p>No authors yet.</p>`

  // Template
  return paged(members.map((author) => authorSection(author, view)), page)
}

/* The pages that an author wrote, and those that they contributed to, each newest first, without earlier versions. */
export function pagesBy(author: Author, site: Site): { written: Page[], contributed: { page: Page, contributions: PageContribution[] }[] } {
  const pages = pagesOf(site).filter((page) => !page.versionOf).sort(byDateIssued)
  const isAuthor = (other: Author) => isSame(other, author)
  return {
    written: pages.filter((page) => [...page.authors].some(isAuthor)),
    contributed: pages.map((page) => ({ page, contributions: [...page.contributions].filter((contribution) => isAuthor(contribution.author)) }))
      .filter(({ contributions }) => contributions.length > 0),
  }
}

function authorSection(author: Author, view: View) {
  // Defaults
  const { renderMarkdown, raw, site } = view
  const bio = view.text(author.bio)
  const id = author.identifier
  const { written, contributed } = pagesBy(author, site)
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
    ${linkList(articles, view, { dated: true })}
    ${others.length > 0 && html`<h3>Pages</h3>`}
    ${linkList(others, view, { dated: true })}
    ${contributions.length > 0 && html`<h3>Contributions</h3>
    <ul>${contributions}</ul>`}
  </section>`
}

function contributionItem(contribution: PageContribution, page: Page, view: View) {
  // Template
  return html`<li>${link(page, view)}: ${view.text(contribution.description)}</li>`
}
