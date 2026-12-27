/* The content of the page that lists the series: every series in
   data/page-series.yml, each with its pages, first to last. */
import type { PageSeries } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { html, optional } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import linkList, { datedLink } from '../element/link-list.ts'

export default function series(site: Website) {
  // Defaults
  /* Only shown on the page of this collection */
  const members = site.members<PageSeries>(site.collection('page-series')!)
  if (members.length === 0) return html`<p>No series yet.</p>`

  // Template
  return members.map((item) => seriesSection(site, item))
}

function seriesSection(site: Website, item: PageSeries) {
  // Defaults
  const id = site.nameOf(item)
  const url = site.placeOf(item)
  /* Linked when it has a page of its own, rather than a place in this one */
  const title = !url || url.includes('#') ? titleOf(item) : html`<a href="${url}">${titleOf(item)}</a>`

  // Template
  return html`<section class="series" id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">${title}</h2>
    ${optional`<p>${titleOf({ title: item.description })}</p>`}
    ${linkList((item.pages ?? []).map(datedLink(site)), { ordered: true })}
  </section>`
}
