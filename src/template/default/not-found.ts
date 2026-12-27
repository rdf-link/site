/* The template not-found, which the default page for missing addresses has: its description and
   Markdown, then links to its related pages. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { textIn } from '../../utils/language.ts'
import { html, optional } from '../../utils/markup.ts'
import linkList, { linkTo } from '../element/link-list.ts'

export default function notFound(site: Website, page: Page) {
  // Defaults
  const related = [...page.related].map((item) => linkTo(site, item)).sort((a, b) => a.title.localeCompare(b.title, 'en'))

  // Template
  return html`
    ${optional`<p>${textIn(page.description, page.languageTag)}</p>`}
    ${site.contentOf(page)}
    ${linkList(related)}`
}
