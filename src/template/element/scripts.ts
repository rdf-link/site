/* The scripts of every page, then those of the page's script front matter. */
import { html } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import type { IPage } from '../../type/mod.ts'

export const SCRIPTS = [
  '/js/site-nav.js',
  '/js/page-bookmark.js',
  '/js/page-list.js',
  '/js/page-table-of-contents.js',
  '/pagefind/pagefind-component-ui.js',
]

export default function scripts(page: IPage) {
  // Defaults
  const urls = [...SCRIPTS, ...list(page.script)]

  // Template
  return urls.map((url) => html`<script src="${url}" type="module"></script>`)
}
