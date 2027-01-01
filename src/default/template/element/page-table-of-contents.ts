/* The <page-table-of-contents> component, in
   asset/js/page-table-of-contents.ts, with the page's front matter:
   outlineMinLevel and outlineMaxLevel, the heading levels it lists, such as 2
   and 4, the defaults on pages of type Article, in site.yml. With only one,
   the other is 2 or 6. Without either, there is none. The sections come from
   utils/outline.ts; with fewer than two, there is none. They are numbered
   when the page has numbered headings. It goes in the aside, see layout/main.ts. */
import { attributes, html, type Markup } from '../../../utils/markup.ts'
import { outline } from '../../../utils/outline.ts'
import type { View } from '../../../view/mod.ts'
import { PAGE } from '../../../vocabulary/mod.ts'

export default function pageTableOfContents(content: Markup, { page }: View) {
  if (!page.outlineMinLevel && !page.outlineMaxLevel) return null

  // Defaults
  const items = outline(content.value, page.outlineMinLevel ?? 2, page.outlineMaxLevel ?? 6)
  const numbered = page.headingStyle === PAGE.Numbered

  // Template
  return items.length > 0 && html`<page-table-of-contents${attributes({ numbered, items })}></page-table-of-contents>`
}
