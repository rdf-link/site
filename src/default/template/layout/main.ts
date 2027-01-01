/* The main element: the breadcrumb, then the article, with the page's title,
   a note on an earlier version, and its content, then the aside, with the table of contents, left out when
   there is none, then the page's links. layout.css places the aside beside the
   article on screens wide enough for both, and over it otherwise. The article
   alone is searched, and has the page's type as a filter. */
import { attributes, html, optional } from '../../../utils/markup.ts'
import { titleOf } from '../../../utils/order.ts'
import pageBreadcrumb from '../element/page-breadcrumb.ts'
import pageLinks from '../element/page-links.ts'
import pageTableOfContents from '../element/page-table-of-contents.ts'
import pageVersion from '../element/page-version.ts'
import type { View } from '../../../view/mod.ts'
import { PAGE } from '../../../vocabulary/mod.ts'

export default function main(view: View) {
  // Defaults
  const { page, types } = view
  /* What differs from one page to another. Every page has a template */
  const content = html`${view.render(page.template!, page)}`
  const numbered = page.headingStyle === PAGE.Numbered && 'numbered-headings'
  const isSearched = page.inSearch !== false
  const type = types.nameOf(page)

  // Template
  return html`<main${attributes({ class: numbered })}>
      ${pageBreadcrumb(view)}
      <article${attributes({ 'data-pagefind-body': isSearched, 'data-pagefind-filter': isSearched && `type:${type === 'CollectionPage' ? 'Collection' : type}` })}>
        ${optional`<h1>${titleOf(page)}</h1>`}
        ${pageVersion(view)}
        ${content}
      </article>
      ${optional`<aside>${pageTableOfContents(content, view)}</aside>`}
      ${pageLinks(view)}
    </main>`
}
