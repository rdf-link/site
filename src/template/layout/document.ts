/* The whole HTML document, for every page: the only template that
   build/render.ts makes HTML files with. */
import { html } from '../../utils/markup.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import scripts from '../element/scripts.ts'
import footer from './footer.ts'
import head from './head.ts'
import header from './header.ts'
import main from './main.ts'

export default function htmlDocument(site: ISite, page: IPage) {
  return html`<!DOCTYPE html>
<html lang="${page.language}">
  ${head(site, page)}
  <body id="body" class="${page.type.toLowerCase()}">
    ${header(site, page)}
    ${main(site, page)}
    ${footer(site)}
    ${scripts(page)}
  </body>
</html>`
}
