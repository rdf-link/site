/* The links at the end of a page, after the article: each series it is in,
   from data/page-series.yml, with every page in it, the page itself marked but
   not linked, and the previous and next pages in it; then its related content, and
   its versions.
   Left out when there are no links. The colophon links to each series here. Styled in page-links.css.

   The related front matter is one or more references, a page or a reference:
   each shows with its title, in alphabetical order. */
import type { Page, PageSeries } from '../../../object/page/mod.ts'
import { versionsOf } from '../../../site/mod.ts'
import { formatDay } from '../../../utils/date.ts'
import { html, join, optional } from '../../../utils/markup.ts'
import { byTitle, lastChanged } from '../../../utils/order.ts'
import { isSame } from '../../../utils/thing.ts'
import { link, linkTo, time, type View } from '../../../view/mod.ts'
import linkList from './link-list.ts'

/* The id of a series at the end of its pages */
export const seriesAnchor = ({ identifier }: PageSeries) => `page-series-${identifier}`

export default function pageLinks(view: View) {
  // Defaults
  const { page } = view
  const content = join([
    ...[...page.series].sort(byTitle).map((series) => seriesPages(series, view)),
    related(view),
    versions(view),
  ], '\n')

  // Template
  return optional`<section class="page-links">
    ${content}
  </section>`
}

function seriesPages(series: PageSeries, view: View) {
  const { page, text } = view
  // Defaults
  const anchor = seriesAnchor(series)
  const titleId = `title-of-${anchor}`
  /* The page is in it */
  const position = series.positionOf(page)!
  /* A copy, as a list in RDF has its last item at -1 */
  const pages = [...series.pages ?? []]

  // Template
  return html`<nav class="page-series" id="${anchor}" aria-labelledby="${titleId}">
    <h2 id="${titleId}"><span>Series</span> ${link(series, view)}</h2>
    ${optional`<p>${text(series.description)}</p>`}
    ${linkList(pages, view, { ordered: true })}
    ${pagination(pages[position - 2], pages[position], view)}
  </nav>`
}

function pagination(previous: Page | undefined, next: Page | undefined, view: View) {
  // Defaults
  const linkWith = (page: Page, label: string, attributes: Record<string, string>) => link(page, view, { text: html`<span>${label}</span> ${linkTo(page, view).title}`, attributes })

  // Template
  return (previous || next) && html`<div class="previous-next">
    ${previous && linkWith(previous, 'Previous', { rel: 'prev' })}
    ${next && linkWith(next, 'Next', { class: 'next', rel: 'next' })}
  </div>`
}

function related(view: View) {
  // Defaults
  const items = [...view.page.related].sort(byTitle)

  // Template
  return optional`<nav class="page-related" aria-labelledby="page-related-title">
    <h2 id="page-related-title">Related content</h2>
    ${linkList(items, view)}
  </nav>`
}

/* From the current one, each with when it last changed, for those on the site */
function versions(view: View) {
  // Defaults
  const { changelog } = view.page
  const [current, ...others] = versionsOf(view.page)
  if (others.length === 0) return null

  // Template
  return html`<nav class="page-versions" aria-labelledby="page-versions-title">
    <h2 id="page-versions-title">Versions</h2>
    <ul>${[current!, ...others].map((version) => versionItem(version, version === current, view))}</ul>
    ${changelog && html`<p>${link(changelog, view, { text: 'What changed in each' })}</p>`}
  </nav>`
}

function versionItem(version: Page, isLatest: boolean, view: View) {
  // Defaults
  const text = version.versionNumber ?? linkTo(version, view).title
  const name = isSame(version, view.page) ? html`<span aria-current="page">${text}</span>` : link(version, view, { text })
  const changed = lastChanged(version)

  // Template
  return html`<li>${join([name, isLatest && 'current version', changed && time(changed, formatDay)], ', ')}</li>`
}
