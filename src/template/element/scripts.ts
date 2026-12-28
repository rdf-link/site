/* The scripts of every page, then those of the page's script front matter, in alphabetical
   order: they are modules, which load what they need themselves. */
import { html } from '../../utils/markup.ts'
import type { View } from '../view.ts'

/* Those that every page loads, unless the site leaves one out. Pagefind makes the last */
const SCRIPTS = [
  '/js/site-nav.js',
  '/js/page-bookmark.js',
  '/js/page-list.js',
  '/js/page-table-of-contents.js',
  '/pagefind/pagefind-component-ui.js',
]

export default function scripts({ page, site }: View) {
  // Defaults
  const files = new Set([...site.assets].map((file) => file.url))
  const urls = [...SCRIPTS.filter((url) => files.has(url) || url.startsWith('/pagefind/')), ...[...page.scripts].map(({ value }) => site.local(value)).sort()]

  // Template
  return urls.map((url) => html`<script src="${url}" type="module"></script>`)
}
