/* The links at the end of a page, after the article: each series it is in,
   from data/page-series.yml, with every page in it, the page itself marked but
   not linked, and the previous and next pages in it; then its related content.
   Left out when there are no links. The colophon links to each series here. Styled in page-links.css.

   The related front matter is one or more references, a page or a link:
   each shows with its title, in alphabetical order.
   A page with the template not-found has them in its content instead. */
import type { Page, PageSeries } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { html, join, optional } from '../../utils/markup.ts'
import { byTitle, titleOf } from '../../utils/order.ts'
import { isSame } from '../../utils/same.ts'
import linkList, { linkTo } from './link-list.ts'

/* The id of a series at the end of its pages */
export const seriesAnchor = (site: Website, series: PageSeries) => `page-series-${site.nameOf(series)}`

export default function pageLinks(site: Website, page: Page) {
  // Defaults
  const hasRelated = page.template === 'not-found'
  const content = join([
    ...site.seriesOf(page).map(({ series, position }) => seriesPages(site, series, position, page)),
    !hasRelated && related(site, page),
  ], '\n')

  // Template
  return optional`<section class="page-links">
    ${content}
  </section>`
}

function seriesPages(site: Website, series: PageSeries, position: number, page: Page) {
  // Defaults
  const anchor = seriesAnchor(site, series)
  const titleId = `title-of-${anchor}`
  const url = site.placeOf(series)
  const title = url ? html`<a href="${url}">${titleOf(series)}</a>` : titleOf(series)
  const description = titleOf({ title: series.description })
  /* A copy, as a list in RDF has its last item at -1 */
  const pages = [...series.pages ?? []]
  const links = pages.map((item) => ({ ...linkTo(site, item), title: titleOf(item), isCurrent: isSame(item, page) }))

  // Template
  return html`<nav class="page-series" id="${anchor}" aria-labelledby="${titleId}">
    <h2 id="${titleId}"><span>Series</span> ${title}</h2>
    ${optional`<p>${description}</p>`}
    ${linkList(links, { ordered: true })}
    ${pagination(pages[position - 2], pages[position])}
  </nav>`
}

function pagination(previous: Page | undefined, next: Page | undefined) {
  return (previous || next) && html`<div class="previous-next">
    ${previous && html`<a href="${previous.url}" rel="prev"><span>Previous</span> ${titleOf(previous)}</a>`}
    ${next && html`<a class="next" href="${next.url}" rel="next"><span>Next</span> ${titleOf(next)}</a>`}
  </div>`
}

function related(site: Website, page: Page) {
  // Defaults
  const items = [...page.related].sort(byTitle).map((item) => linkTo(site, item))

  // Template
  return optional`<nav class="page-related" aria-labelledby="page-related-title">
    <h2 id="page-related-title">Related content</h2>
    ${linkList(items)}
  </nav>`
}
