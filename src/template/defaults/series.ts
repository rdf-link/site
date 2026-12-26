/* The content of the page that lists the series: every series in
   data/page-series.yml, each with its pages, first to last. */
import { html, optional } from '../../utils/markup.ts'
import type { IPage, ISeries, ISite } from '../../type/mod.ts'
import linkList, { datedLink } from '../element/link-list.ts'

/* Unless the site has its own page for that collection */
export const SERIES = {
  type: 'CollectionPage',
  url: '/series',
  title: 'Series',
  collection: 'page-series',
} satisfies IPage

export default function series(site: ISite) {
  if (site.series.length === 0) return html`<p>No series yet.</p>`
  return site.series.map(seriesSection)
}

function seriesSection(series: ISeries) {
  // Defaults
  /* Linked when it has a page of its own, rather than a place in this one */
  const title = series.url?.includes('#') ? series.title : html`<a href="${series.url}">${series.title}</a>`

  // Template
  return html`<section class="series" id="${series.id}" aria-labelledby="${series.id}-title">
    <h2 id="${series.id}-title">${title}</h2>
    ${optional`<p>${series.description}</p>`}
    ${linkList(series.pages.map(datedLink), { ordered: true })}
  </section>`
}
