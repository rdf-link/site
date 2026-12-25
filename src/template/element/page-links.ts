/* The links at the end of a page, after the article: the series it is in, from
   data/page-series.yml, with every page in it, the page itself marked but not
   linked, and the previous and next pages in it; then its related content.
   Left out when there are no links. The series has the id page-series, which the
   colophon links to. Styled in page-links.css.

   The related front matter is one or more references, as in site.reference:
   each shows with the title found there, and is left out when there is none.
   The page for missing addresses has them in its content instead: see
   defaults/not-found.ts. */
import { html, join, optional } from '../../utils/markup.ts'
import type { IPage, IReference, ISeries, ISite } from '../../type/mod.ts'
import linkList from './link-list.ts'
import references from '../../utils/references.ts'

export default function pageLinks(site: ISite, page: IPage) {
  // Defaults
  const series = site.seriesOf(page)
  const content = join([
    series && seriesPages(series, page),
    page !== site.notFoundPage && related(references(site, page.related)),
  ], '\n')

  // Template
  return optional`<section class="page-links">
    ${content}
  </section>`
}

function seriesPages(series: ISeries & { position: number }, page: IPage) {
  // Defaults
  const title = series.url ? html`<a href="${series.url}">${series.title}</a>` : series.title
  const links = series.pages.map((item) => ({ title: item.title, url: item.url, isCurrent: item === page }))
  const previous = series.pages[series.position - 2]
  const next = series.pages[series.position]

  // Template
  return html`<nav class="page-series" id="page-series" aria-labelledby="page-series-title">
    <h2 id="page-series-title"><span>Series</span> ${title}</h2>
    ${optional`<p>${series.description}</p>`}
    ${linkList(links, { ordered: true })}
    ${pagination(previous, next)}
  </nav>`
}

function pagination(previous: IPage | undefined, next: IPage | undefined) {
  return (previous || next) && html`<div class="previous-next">
    ${previous && html`<a href="${previous.url}" rel="prev"><span>Previous</span> ${previous.title}</a>`}
    ${next && html`<a class="next" href="${next.url}" rel="next"><span>Next</span> ${next.title}</a>`}
  </div>`
}

function related(items: IReference[]) {
  return optional`<nav class="page-related" aria-labelledby="page-related-title">
    <h2 id="page-related-title">Related content</h2>
    ${linkList(items)}
  </nav>`
}
