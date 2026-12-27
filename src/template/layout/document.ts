/* The whole HTML document, for every page: the only template that
   build/render.ts makes HTML files with. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../site/mod.ts'
import { html } from '../../utils/markup.ts'
import scripts from '../element/scripts.ts'
import { View } from '../view.ts'
import footer from './footer.ts'
import head from './head.ts'
import header from './header.ts'
import main from './main.ts'

export default function htmlDocument(page: Page, site: Website) {
  const view = new View(site, page)

  // Template
  return html`<!DOCTYPE html>
<html lang="${page.languageTag}">
  ${head(view)}
  <body id="body" class="${site.typeOf(page).toLowerCase()}">
    ${header(view)}
    ${main(view)}
    ${footer(view)}
    ${scripts(view)}
  </body>
</html>`
}
