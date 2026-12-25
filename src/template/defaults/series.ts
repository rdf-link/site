/* The content of the page that lists the series: every series in
   data/page-series.yml, each with its pages, first to last. */
import { html, optional } from '../../utils/markup.ts'
import type { IPage, ISeries, ISite } from '../../type/mod.ts'
import linkList, { datedLink } from '../element/link-list.ts'

/* The defaults of its entry in data/page-collection.yml */
export const SERIES = {
  type: 'Collection',
  url: '/series',
  title: 'Series',
  memberType: 'PageSeries',
} satisfies IPage

export default function series(site: ISite) {
  if (site.series.length === 0) return html`<p>No series yet.</p>`
  return site.series.map(seriesSection)
}

function seriesSection(series: ISeries) {
  return html`<section class="series" id="${series.id}" aria-labelledby="${series.id}-title">
    <h2 id="${series.id}-title">${series.title}</h2>
    ${optional`<p>${series.description}</p>`}
    ${linkList(series.pages.map(datedLink), { ordered: true })}
  </section>`
}
