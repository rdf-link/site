/* The main element: the breadcrumb, then the article, with the page's title
   and its content, then the aside, with the table of contents, left out when
   there is none, then the page's links. layout.css places the aside beside the
   article on screens wide enough for both, and over it otherwise. The article
   alone is searched, and has the page's type as a filter. Its content is what differs from one type of page to
   another: see the page and defaults folders. A page of any other type has its Markdown,
   then the properties that its type declares, if it is a declared one. */
import { attributes, html, optional, type Markup } from '../../utils/markup.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import { typedPage } from '../element/entry.ts'
import pageBreadcrumb from '../element/page-breadcrumb.ts'
import pageLinks from '../element/page-links.ts'
import pageTableOfContents from '../element/page-table-of-contents.ts'
import article from '../page/article.ts'
import bookmarks, { BOOKMARKS_PAGE } from '../defaults/bookmarks.ts'
import collection from '../page/collection.ts'
import home, { HOME_PAGE } from '../defaults/home.ts'
import notFound from '../defaults/not-found.ts'

export default function main(site: ISite, page: IPage) {
  // Defaults
  const content = pageContent(site, page)
  const numbered = page.headingStyle === 'Numbered' && 'numbered-headings'
  const isSearched = page.inSearch !== false

  // Template
  return html`<main${attributes({ class: numbered })}>
      ${pageBreadcrumb(site, page)}
      <article${attributes({ 'data-pagefind-body': isSearched, 'data-pagefind-filter': isSearched && `type:${page.type === 'CollectionPage' ? 'Collection' : page.type}` })}>
        ${optional`<h1>${page.title}</h1>`}
        ${content}
      </article>
      ${optional`<aside>${pageTableOfContents(page, content)}</aside>`}
      ${pageLinks(site, page)}
    </main>`
}

function pageContent(site: ISite, page: IPage): Markup {
  if (page === site.notFoundPage) return notFound(site, page)
  if (page.url === BOOKMARKS_PAGE.url) return bookmarks(site, page)
  if (page.type === 'CollectionPage') return collection(site, page)
  if (page.type === 'Article') return article(site, page)
  const type = site.type(page.type)
  if (type) return typedPage(site, page, type)
  /* A homepage of the site's own has content, even when its Markdown is empty */
  if (page.url === HOME_PAGE.url && !page.content) return home(site, page)
  return page.content ?? html``
}
