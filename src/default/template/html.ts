/* The template html: the HTML of every page, a whole document around what the template of the page
   gives. The body has the class nojs, for stylesheets, until its first script removes it, before anything
   shows: so only without JavaScript does it stay. */
import type { Page } from '../../object/page/mod.ts'
import { html } from '../../utils/markup.ts'
import scripts from './element/scripts.ts'
import type { View } from '../../view/mod.ts'
import footer from './layout/footer.ts'
import head from './layout/head.ts'
import header from './layout/header.ts'
import main from './layout/main.ts'

export default function document(page: Page, view: View) {
  // Template
  return html`<!DOCTYPE html>
<html lang="${page.languageTag}">
  ${head(view)}
  <body id="body" class="${view.types.nameOf(page).toLowerCase()} nojs">
    <script>document.body.classList.remove('nojs')</script>
    ${header(view)}
    ${main(view)}
    ${footer(view)}
    ${scripts(view)}
  </body>
</html>`
}
