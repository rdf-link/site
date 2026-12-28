/* A note at the start of an earlier version of a page, which leads to the current one, and to what changed. */
import { html } from '../../../utils/markup.ts'
import { link, type View } from '../../../view/mod.ts'

export default function pageVersion(view: View) {
  // Defaults
  const { page: { changelog, versionNumber, versionOf } } = view
  if (!versionOf) return null
  const text = versionOf.versionNumber ? `current version, ${versionOf.versionNumber}` : 'current version'

  // Template
  return html`<p class="note" data-pagefind-ignore>This is ${versionNumber ? `version ${versionNumber}` : 'an earlier version'} of this page. See the ${link(versionOf, view, { text, attributes: { rel: 'latest-version' } })}${changelog && html`, or ${link(changelog, view, { text: 'what changed' })}`}.</p>`
}
