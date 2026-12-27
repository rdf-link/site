/* The main element: the breadcrumb, then the article, with the page's title
   and its content, then the aside, with the table of contents, left out when
   there is none, then the page's links. layout.css places the aside beside the
   article on screens wide enough for both, and over it otherwise. The article
   alone is searched, and has the page's type as a filter. Its content is what differs from
   one type of page to another: see the page and default folders. A page can name a
   template: one of the site's own, in its template folder, or a default one. One of any other type has its Markdown, then the
   properties that its type declares, if it is a declared one. */
import type { Page } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import type { DefaultTemplate } from '../../content/mod.ts'
import type { Website } from '../../object/mod.ts'
import { attributes, html, optional, type Markup } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import bookmarks from '../default/bookmarks.ts'
import home from '../default/home.ts'
import notFound from '../default/not-found.ts'
import { typedPage, withTemplate } from '../element/entry.ts'
import pageBreadcrumb from '../element/page-breadcrumb.ts'
import pageLinks from '../element/page-links.ts'
import pageTableOfContents from '../element/page-table-of-contents.ts'
import article from '../page/article.ts'
import collection from '../page/collection.ts'

/* By the names that pages have for them */
const TEMPLATES: Record<DefaultTemplate, (site: Website, page: Page) => Markup> = {
  bookmarks,
  home,
  'not-found': notFound,
}

export default function main(site: Website, page: Page) {
  // Defaults
  const content = pageContent(site, page)
  const numbered = page.headingStyle === PAGE.Numbered && 'numbered-headings'
  const isSearched = page.inSearch !== false
  const type = site.typeOf(page)

  // Template
  return html`<main${attributes({ class: numbered })}>
      ${pageBreadcrumb(site, page)}
      <article${attributes({ 'data-pagefind-body': isSearched, 'data-pagefind-filter': isSearched && `type:${type === 'CollectionPage' ? 'Collection' : type}` })}>
        ${optional`<h1>${titleOf(page)}</h1>`}
        ${content}
      </article>
      ${optional`<aside>${pageTableOfContents(page, content)}</aside>`}
      ${pageLinks(site, page)}
    </main>`
}

function pageContent(site: Website, page: Page): Markup {
  const template = site.templateOf(page)
  if (template) return html`${withTemplate(template, site, page)}`
  /* Checked to be there */
  if (page.template) return TEMPLATES[page.template as DefaultTemplate](site, page)
  if (page.types.has(PAGE.CollectionPage)) return collection(site, page)
  if (page.types.has(PAGE.Article)) return article(site, page)
  const type = site.typeOfItem(page)
  if (type) return typedPage(site, page, type)
  return site.contentOf(page) ?? html``
}
