/* The content of the page that lists the series: every series in
   data/page-series.yml, each with its pages, first to last. */
import type { PageSeries } from '@rdf-link/object/page'
import { html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import linkList, { datedLink } from '../element/link-list.ts'
import link from '../element/link.ts'
import type { View } from '../view.ts'

export default function series(view: View) {
  // Defaults
  const { site } = view
  /* Only shown on the page of this collection */
  const members = site.members<PageSeries>(site.collection('page-series')!)
  if (members.length === 0) return html`<p>No series yet.</p>`

  // Template
  return members.map((item) => seriesSection(item, view))
}

function seriesSection(item: PageSeries, { site, text }: View) {
  // Defaults
  const id = site.nameOf(item)
  const url = site.placeOf(item)
  /* Linked when it has a page of its own, rather than a place in this one */
  const title = link(titleOf(item), url?.includes('#') ? undefined : url)

  // Template
  return html`<section class="series" id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">${title}</h2>
    ${optional`<p>${text(item.description)}</p>`}
    ${linkList((item.pages ?? []).map((page) => datedLink(page, site)), { ordered: true })}
  </section>`
}
