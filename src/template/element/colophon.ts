/* The colophon, under the title of pages of type Article: the facts of its
   publication, as a list of names and values. In a book, it is the note on who
   published it and when, often at its end. Each of its series is linked to the
   one at the end of the page, by page-links.ts. Left out when there is nothing to
   show. A date without a time shows without one. Styled in colophon.css.

   Its text is not searched, but each value is a Pagefind filter, named after its
   property: https://pagefind.app/docs/filtering/. Dates are by day, such as
   2026-12-21. The search window has those in searchFilter: see search.ts. */
import type { Page, PageSeries } from '@rdf-link/object/page'
import type { ResourceDate } from '@rdf-link/object/resource'
import { placeOf, priorVersionsOf } from '../../site/mod.ts'
import { formatDate } from '../../utils/date.ts'
import { html, join, optional } from '../../utils/markup.ts'
import { authorsOf, byTitle, tagsOf, titleOf } from '../../utils/order.ts'
import { localName } from '../../utils/words.ts'
import type { View } from '../view.ts'
import link, { anchor } from './link.ts'
import pageFiles from './page-files.ts'
import { seriesAnchor } from './page-links.ts'
import tags from './tags.ts'
import time from './time.ts'

export default function colophon(view: View) {
  // Defaults
  const { page, site } = view
  const { changelog } = page
  const authors = authorsOf(page)
  const articles = site.collection('article')
  const series = [...page.series].sort(byTitle)
  const status = page.versionNumber && page.status && localName(page.status)
  const priorVersions = join(priorVersionsOf(page).map((prior) => priorVersion(prior, view)), ', ')
  const files = pageFiles(view)
  const formats = files.length > 1 && join(files.map(formatLink), ', ')
  const tagList = tags(tagsOf(page), articles && placeOf(articles, site), { filter: 'tag' })
  const items = join([
    authors.length > 0 && html`<dt>${authors.length > 1 ? 'Authors' : 'Author'}</dt>${authors.map((author) => html`<dd data-pagefind-filter="author">${link(author, view, { attributes: { rel: 'author' } })}</dd>`)}`,
    page.dateIssued && date('Published', 'dateIssued', page.dateIssued),
    page.dateModified && date('Updated', 'dateModified', page.dateModified),
    optional`<dt>Version</dt><dd data-pagefind-filter="versionNumber">${page.versionNumber}</dd>`,
    optional`<dt>Status</dt><dd data-pagefind-filter="status">${status}</dd>`,
    series.length > 0 && html`<dt>Series</dt>${series.map((part) => seriesPart(part, page))}`,
    optional`<dt>Prior versions</dt><dd>${priorVersions}</dd>`,
    changelog && html`<dt>Changes</dt><dd>${link(changelog, view)}</dd>`,
    optional`<dt>Tags</dt><dd>${tagList}</dd>`,
    formats && html`<dt>Formats</dt><dd>${formats}</dd>`,
  ], '\n    ')

  // Template
  return optional`<dl class="colophon" data-pagefind-ignore>
    ${items}
  </dl>`
}

function date(name: string, filter: string, value: ResourceDate) {
  return html`<dt>${name}</dt><dd data-pagefind-filter="${filter}:${value.text.slice(0, 10)}">${time(value, formatDate)}</dd>`
}

function seriesPart(series: PageSeries, page: Page) {
  return html`<dd>${anchor(titleOf(series), `#${seriesAnchor(series)}`, { 'data-pagefind-filter': 'series' })}, part ${series.positionOf(page)} of ${series.pages?.length}</dd>`
}

/* A link to the file of the page in a format, but for HTML, which is the page itself */
function formatLink({ url, name }: { url: string, name: string }) {
  return name === 'HTML' ? html`<span aria-current="page">${name}</span>` : anchor(name, url)
}

function priorVersion(prior: Page, view: View) {
  return link(prior, view, { text: prior.versionNumber, attributes: { 'data-pagefind-filter': 'priorVersion' } })
}
