/* The content of the changelog of a page: its Markdown, if it has any, then each version of the page, from the current
   one, with its versionNotes, and how its Markdown differs from that of the version before, when the site
   has both. Styled in changelog.css. */
import type { Page } from '@rdf-link/object/page'
import { Version, versionsOf } from '../../site/mod.ts'
import { formatDay } from '../../utils/date.ts'
import { diffText, type IPart, type Row } from '../../utils/diff.ts'
import { splitFrontMatter } from '../../utils/front-matter.ts'
import { attributes, html, join, optional, raw } from '../../utils/markup.ts'
import { lastChanged } from '../../utils/order.ts'
import { as, isSame } from '../../utils/thing.ts'
import { link, linkTo, time, type View } from '../../view/mod.ts'

export default function changelog(page: Page, view: View) {
  // Defaults
  const current = [...view.site.pages].find((other) => !other.versionOf && isSame(other.changelog, page))
  if (!current) return view.report('has the template changelog, but is not the changelog of a page')
  const versions = versionsOf(current)

  // Template
  return html`${view.content}
    ${versions.map((version, index) => versionSection(version, versions[index + 1], index === 0, view))}`
}

function versionSection(version: Page, before: Page | undefined, isLatest: boolean, view: View) {
  // Defaults
  const { renderMarkdown, text } = view
  const number = version.versionNumber
  const changed = lastChanged(version)
  const notes = text(as(Version, version).notes)
  const details = join([isLatest && 'Current version', changed && time(changed, formatDay)], ' · ')

  // Template
  return html`<section class="version">
    <h2${attributes({ id: number && versionAnchor(number) })}>${link(version, view, { text: number ? `Version ${number}` : linkTo(version, view).title })}</h2>
    ${optional`<p class="byline">${details}</p>`}
    ${notes && raw(renderMarkdown(notes))}
    ${before && differences(before, version, view)}
  </section>`
}

/* The id of a version in the changelog */
export const versionAnchor = (number: string) => `version-${number.replace(/[^\w.-]+/g, '-')}`

function differences(before: Page, after: Page, { publication: { files } }: View) {
  // Defaults
  const [old, own] = [before, after].map(({ value }) => files.get(value)?.text)
  if (old === undefined || own === undefined) return null
  const rows = diffText(splitFrontMatter(old).body, splitFrontMatter(own).body)
  const since = before.versionNumber ? `version ${before.versionNumber}` : 'the version before'
  if (rows.length === 0) return html`<p>The text is the same as in ${since}.</p>`

  // Template
  return html`<details>
      <summary>Differences from ${since}</summary>
      <div class="diff">${rows.map(diffRow)}</div>
    </details>`
}

/* Each line on its own, as the element of the diff keeps the spaces in it */
function diffRow(row: Row) {
  return row ? html`<div class="${row.kind}">${row.parts.map(diffPart)}</div>` : html`<div class="gap" aria-label="Lines that are the same">⋯</div>`
}

function diffPart({ kind, text }: IPart) {
  if (kind === 'removed') return html`<del>${text}</del>`
  return kind === 'added' ? html`<ins>${text}</ins>` : text
}
