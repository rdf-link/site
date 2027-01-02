/* The content of the page that lists the series: every series in
   data/page-series.yml, each with its pages, first to last. */
import type { CollectionPage, Page, PageSeries } from '../../object/page/mod.ts'
import { placeOf } from '../../site/mod.ts'
import { html, optional } from '../../utils/markup.ts'
import linkList from './element/link-list.ts'
import paged from './element/paged.ts'
import { link, type View } from '../../view/mod.ts'

export default function series(page: Page, view: View) {
  // Defaults
  /* Only shown on the page of this collection */
  const members = view.types.members<PageSeries>((page as CollectionPage).collection!)
  if (members.length === 0) return html`<p>No series yet.</p>`

  // Template
  return paged(members.map((item) => seriesSection(item, view)), page)
}

function seriesSection(item: PageSeries, view: View) {
  const { site, text } = view
  // Defaults
  const id = item.identifier
  /* Linked when it has a page of its own, rather than a place in this one */
  const title = placeOf(item, site)?.includes('#') ? text(item.title) : link(item, view)

  // Template
  return html`<section class="series" id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">${title}</h2>
    ${optional`<p>${text(item.description)}</p>`}
    ${linkList([...item.pages ?? []], view, { dated: true, ordered: true })}
  </section>`
}
