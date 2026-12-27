/* The scripts of every page, then those of the page's script front matter, in alphabetical
   order: they are modules, which load what they need themselves. */
import { SCRIPTS } from '../../read/mod.ts'
import { html } from '../../utils/markup.ts'
import type { View } from '../view.ts'

export default function scripts({ page, site }: View) {
  // Defaults
  const urls = [...SCRIPTS, ...[...page.scripts].map(({ value }) => site.local(value)).sort()]

  // Template
  return urls.map((url) => html`<script src="${url}" type="module"></script>`)
}
