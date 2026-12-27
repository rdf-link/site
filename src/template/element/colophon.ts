/* The colophon, under the title of pages of type Article: the facts of its
   publication, as a list of names and values. In a book, it is the note on who
   published it and when, often at its end. Each of its series is linked to the
   one at the end of the page, by page-links.ts. Left out when there is nothing to
   show. A date without a time shows without one. Styled in colophon.css.

   Its text is not searched, but each value is a Pagefind filter, named after its
   property: https://pagefind.app/docs/filtering/. Dates are by day, such as
   2026-12-21. The search window has those in searchFilter: see search.ts. */
import type { Page, PageDate, PageSeries } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { formatDate } from '../../utils/date.ts'
import { html, join, optional } from '../../utils/markup.ts'
import { byName } from '../../utils/order.ts'
import { localName } from '../../utils/words.ts'
import type { SearchFilter } from '../../type/mod.ts'
import authorLink from './author-link.ts'
import { linkTo } from './link-list.ts'
import pageFiles from './page-files.ts'
import { seriesAnchor } from './page-links.ts'
import tags, { tagsOf } from './tags.ts'
import time from './time.ts'

export default function colophon(site: Website, page: Page) {
  // Defaults
  const authors = [...page.authors].sort(byName)
  const articles = site.collection('article')
  const series = site.seriesOf(page)
  const status = page.version && page.status && localName(page.status)
  const priorVersions = join([...page.priorVersions].map((prior) => priorVersion(site, prior)), ', ')
  const files = pageFiles(site, page)
  const formats = files.length > 1 && join(files.map(formatLink), ', ')
  const tagList = tags(tagsOf(page), articles && site.placeOf(articles), { filter: 'tag' })
  const items = join([
    authors.length > 0 && html`<dt>${authors.length > 1 ? 'Authors' : 'Author'}</dt>${authors.map((author) => html`<dd data-pagefind-filter="author">${authorLink(site, author)}</dd>`)}`,
    page.dateIssued && date('Published', 'dateIssued', page.dateIssued),
    page.dateModified && date('Updated', 'dateModified', page.dateModified),
    optional`<dt>Version</dt><dd data-pagefind-filter="version">${page.version}</dd>`,
    optional`<dt>Status</dt><dd data-pagefind-filter="status">${status}</dd>`,
    series.length > 0 && html`<dt>Series</dt>${series.map((part) => seriesPart(site, part))}`,
    optional`<dt>Prior versions</dt><dd>${priorVersions}</dd>`,
    optional`<dt>Tags</dt><dd>${tagList}</dd>`,
    formats && html`<dt>Formats</dt><dd>${formats}</dd>`,
  ], '\n    ')

  // Template
  return optional`<dl class="colophon" data-pagefind-ignore>
    ${items}
  </dl>`
}

function date(name: string, filter: SearchFilter, value: PageDate) {
  return html`<dt>${name}</dt><dd data-pagefind-filter="${filter}:${value.text.slice(0, 10)}">${time(value, formatDate)}</dd>`
}

function seriesPart(site: Website, { series, position }: { series: PageSeries, position: number }) {
  return html`<dd><a href="#${seriesAnchor(site, series)}" data-pagefind-filter="series">${linkTo(site, series).title}</a>, part ${position} of ${series.pages?.length}</dd>`
}

/* A link to the file of the page in a format, but for HTML, which is the page itself */
function formatLink({ url, name }: { url: string, name: string }) {
  return name === 'HTML' ? html`<span aria-current="page">${name}</span>` : html`<a href="${url}">${name}</a>`
}

function priorVersion(site: Website, prior: Page) {
  const url = site.local(prior.value)
  return html`<a href="${url}" data-pagefind-filter="priorVersion">${prior.version ?? url}</a>`
}
