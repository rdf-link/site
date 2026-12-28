/* A note at the start of an earlier version of a page, which leads to the current one. */
import { html } from '../../../utils/markup.ts'
import { link, type View } from '../../../view/mod.ts'

export default function pageVersion(view: View) {
  // Defaults
  const { page: { versionNumber, versionOf } } = view
  if (!versionOf) return null
  const text = versionOf.versionNumber ? `current version, ${versionOf.versionNumber}` : 'current version'

  // Template
  return html`<p class="note" data-pagefind-ignore>This is ${versionNumber ? `version ${versionNumber}` : 'an earlier version'} of this page. See the ${link(versionOf, view, { text, attributes: { rel: 'latest-version' } })}.</p>`
}
