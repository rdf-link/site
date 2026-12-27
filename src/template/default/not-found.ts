/* The template not-found, which the default page for missing addresses has: its description and
   Markdown, then links to its related pages. */
import { html, optional } from '../../utils/markup.ts'
import linkList, { linkTo } from '../element/link-list.ts'
import type { View } from '../view.ts'

export default function notFound({ content, page, site, text }: View) {
  // Defaults
  const related = [...page.related].map((item) => linkTo(item, site)).sort((a, b) => a.title.localeCompare(b.title, 'en'))

  // Template
  return html`
    ${optional`<p>${text(page.description)}</p>`}
    ${content}
    ${linkList(related)}`
}
