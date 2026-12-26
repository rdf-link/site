/* The colophon, under the title of pages of type Article: the facts of its
   publication, as a list of names and values. In a book, it is the note on who
   published it and when, often at its end. Each of its series is linked to the
   one at the end of the page, by page-links.ts. Left out when there is nothing to
   show. A date without a time shows without one. Styled in colophon.css.

   Its text is not searched, but each value is a Pagefind filter, named after its
   property: https://pagefind.app/docs/filtering/. Dates are by day, such as
   2026-12-21. The search window has those in searchFilter: see search.ts. */
import authorsNamed from '../../utils/authors.ts'
import { formatDate } from '../../utils/date.ts'
import { html, join, optional } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import type { IPage, ISeriesPart, ISite, SearchFilter } from '../../type/mod.ts'
import authorLink from './author-link.ts'
import pageFiles from './page-files.ts'
import { seriesAnchor } from './page-links.ts'
import tags from './tags.ts'
import time from './time.ts'

/* What the formats of a page are called, by extension */
const FORMAT_NAMES: Record<string, string> = { html: 'HTML', md: 'Markdown', ttl: 'Turtle' }

export default function colophon(site: ISite, page: IPage) {
  // Defaults
  const authors = authorsNamed(site, page.author)
  const series = site.seriesOf(page)
  const status = page.version && page.status
  const priorVersions = join(list(page.priorVersion).map(priorVersion), ', ')
  const files = pageFiles(site, page)
  const formats = files.length > 1 && join(files.map(({ url }) => formatLink(url)), ', ')
  const tagList = tags(list(page.tag), site.collection('article')?.url, { filter: 'tag' })
  const items = join([
    authors.length > 0 && html`<dt>${authors.length > 1 ? 'Authors' : 'Author'}</dt>${authors.map((author) => html`<dd data-pagefind-filter="author">${authorLink(author)}</dd>`)}`,
    page.dateIssued && date('Published', 'dateIssued', page.dateIssued),
    page.dateModified && date('Updated', 'dateModified', page.dateModified),
    optional`<dt>Version</dt><dd data-pagefind-filter="version">${page.version}</dd>`,
    optional`<dt>Status</dt><dd data-pagefind-filter="status">${status}</dd>`,
    series.length > 0 && html`<dt>Series</dt>${series.map(seriesPart)}`,
    optional`<dt>Prior versions</dt><dd>${priorVersions}</dd>`,
    optional`<dt>Tags</dt><dd>${tagList}</dd>`,
    formats && html`<dt>Formats</dt><dd>${formats}</dd>`,
  ], '\n    ')

  // Template
  return optional`<dl class="colophon" data-pagefind-ignore>
    ${items}
  </dl>`
}

function date(name: string, filter: SearchFilter, value: string) {
  return html`<dt>${name}</dt><dd data-pagefind-filter="${filter}:${value.slice(0, 10)}">${time(value, formatDate)}</dd>`
}

function seriesPart(series: ISeriesPart) {
  return html`<dd><a href="#${seriesAnchor(series)}" data-pagefind-filter="series">${series.title}</a>, part ${series.position} of ${series.pages.length}</dd>`
}

/* A link to the file of the page in a format, but for HTML, which is the page itself */
function formatLink(url: string) {
  // Defaults
  const extension = url.slice(url.lastIndexOf('.') + 1)
  const name = FORMAT_NAMES[extension] ?? extension

  // Template
  return extension === 'html' ? html`<span aria-current="page">${name}</span>` : html`<a href="${url}">${name}</a>`
}

function priorVersion(prior: string | { version?: string, url: string }) {
  const { version, url } = typeof prior === 'string' ? { url: prior } : prior
  return html`<a href="${url}" data-pagefind-filter="priorVersion">${version ?? url}</a>`
}
