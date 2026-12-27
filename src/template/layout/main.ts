/* The main element: the breadcrumb, then the article, with the page's title
   and its content, then the aside, with the table of contents, left out when
   there is none, then the page's links. layout.css places the aside beside the
   article on screens wide enough for both, and over it otherwise. The article
   alone is searched, and has the page's type as a filter. */
import { PAGE } from '@rdf-link/vocabulary'
import type { DefaultTemplate } from '../../shape/mod.ts'
import { attributes, html, optional, type Markup } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import bookmarks from '../default/bookmarks.ts'
import home from '../default/home.ts'
import notFound from '../default/not-found.ts'
import { typedPage } from '../element/entry.ts'
import pageBreadcrumb from '../element/page-breadcrumb.ts'
import pageLinks from '../element/page-links.ts'
import pageTableOfContents from '../element/page-table-of-contents.ts'
import article from '../page/article.ts'
import collection from '../page/collection.ts'
import type { View } from '../view.ts'

/* By the names that pages have for them */
const TEMPLATES: Record<DefaultTemplate, (view: View) => Markup> = {
  bookmarks,
  home,
  'not-found': notFound,
}

export default function main(view: View) {
  // Defaults
  const { page, site } = view
  const content = pageContent(view)
  const numbered = page.headingStyle === PAGE.Numbered && 'numbered-headings'
  const isSearched = page.inSearch !== false
  const type = site.typeOf(page)

  // Template
  return html`<main${attributes({ class: numbered })}>
      ${pageBreadcrumb(view)}
      <article${attributes({ 'data-pagefind-body': isSearched, 'data-pagefind-filter': isSearched && `type:${type === 'CollectionPage' ? 'Collection' : type}` })}>
        ${optional`<h1>${titleOf(page)}</h1>`}
        ${content}
      </article>
      ${optional`<aside>${pageTableOfContents(content, view)}</aside>`}
      ${pageLinks(view)}
    </main>`
}

/* What differs from one page to another: that of the template that it names, one of the site's
   own or a default one, or else that of its type. Any other page has its Markdown */
function pageContent(view: View): Markup {
  const { content, page, site } = view
  const template = site.template(page.template)
  if (template) return view.own(template)
  /* Checked to be there */
  if (page.template) return TEMPLATES[page.template as DefaultTemplate](view)
  if (page.types.has(PAGE.CollectionPage)) return collection(view)
  if (page.types.has(PAGE.Article)) return article(view)
  const type = site.typeOfItem(page)
  return type ? typedPage(type, view) : content ?? html``
}
