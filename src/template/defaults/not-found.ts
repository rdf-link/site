/* The content of the page shown for a missing address: its description, then
   links to the pages its related property names. Every site has one, which
   notFoundPage sets, in config.md and in the defaults, in config/config.yml. */
import { html, optional } from '../../utils/markup.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import linkList from '../element/link-list.ts'
import references from '../../utils/references.ts'

export default function notFound(site: ISite, page: IPage) {
  // Defaults
  const related = references(site, page.related)

  // Template
  return html`
    ${optional`<p>${page.description}</p>`}
    ${linkList(related)}`
}
