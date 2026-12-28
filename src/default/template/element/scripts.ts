/* The scripts of every page: those of the site, and that of its search window, which Pagefind makes. Then
   those of the page, in alphabetical order. They are modules, which load what they need themselves. */
import { html } from '../../../utils/markup.ts'
import type { View } from '../../../view/mod.ts'

export default function scripts({ page, site }: View) {
  // Defaults
  const urls = [
    ...[...site.scripts].map(({ value }) => site.local(value)),
    '/pagefind/pagefind-component-ui.js',
    ...[...page.scripts].map(({ value }) => site.local(value)).sort(),
  ]

  // Template
  return urls.map((url) => html`<script src="${url}" type="module"></script>`)
}
