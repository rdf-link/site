/* The scripts of every page, then those of the page's script front matter, in alphabetical
   order: they are modules, which load what they need themselves. */
import type { Page } from '@rdf-link/object/page'
import { SCRIPTS } from '../../content/mod.ts'
import type { Website } from '../../object/mod.ts'
import { html } from '../../utils/markup.ts'

export default function scripts(site: Website, page: Page) {
  // Defaults
  const urls = [...SCRIPTS, ...[...page.scripts].map(({ value }) => site.local(value)).sort()]

  // Template
  return urls.map((url) => html`<script src="${url}" type="module"></script>`)
}
