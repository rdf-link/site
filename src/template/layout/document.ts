/* The whole HTML document, for every page: the only template that
   build/render.ts makes HTML files with. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { html } from '../../utils/markup.ts'
import scripts from '../element/scripts.ts'
import footer from './footer.ts'
import head from './head.ts'
import header from './header.ts'
import main from './main.ts'

export default function htmlDocument(site: Website, page: Page) {
  return html`<!DOCTYPE html>
<html lang="${page.languageTag}">
  ${head(site, page)}
  <body id="body" class="${site.typeOf(page).toLowerCase()}">
    ${header(site, page)}
    ${main(site, page)}
    ${footer(site, page)}
    ${scripts(site, page)}
  </body>
</html>`
}
