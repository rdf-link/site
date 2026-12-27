/* The content of a page of type Article: what is about it, such as its author
   and tags, then its Markdown. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { html } from '../../utils/markup.ts'
import colophon from '../element/colophon.ts'

export default function article(site: Website, page: Page) {
  return html`
    ${colophon(site, page)}
    ${site.contentOf(page)}`
}
