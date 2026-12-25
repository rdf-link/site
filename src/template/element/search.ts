/* The search window, which <site-nav> opens: Pagefind's components, with a
   dropdown for each filter in searchFilter, in config.md. Every page has
   its type, in layout/main.ts, and the others are in its colophon, in
   colophon.ts. With faceted, it lists every page before anything is typed, so
   that a filter works by itself too. Without JavaScript, it is empty. Styled in
   search.css, and by Pagefind's own stylesheet:
   https://pagefind.app/docs/search-ui/ */
import { html } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import { FILTERS } from '../../constant/mod.ts'
import type { ISite } from '../../type/mod.ts'

export default function search(site: ISite) {
  // Defaults
  const filters = list(site.searchFilter)

  // Template
  return html`<pagefind-modal>
          <pagefind-config faceted></pagefind-config>
          <pagefind-modal-header>
            <pagefind-input></pagefind-input>
          </pagefind-modal-header>
          <pagefind-modal-body>
            <div class="search-content">
              ${filters.length > 0 && html`<div class="search-filters">
                ${filters.map((name) => html`<pagefind-filter-dropdown filter="${name}" label="${FILTERS[name]}" sort="alphabetical" hide-clear></pagefind-filter-dropdown>`)}
              </div>`}
              <pagefind-summary></pagefind-summary>
              <pagefind-results></pagefind-results>
            </div>
          </pagefind-modal-body>
          <pagefind-modal-footer>
            <pagefind-keyboard-hints></pagefind-keyboard-hints>
          </pagefind-modal-footer>
        </pagefind-modal>`
}
