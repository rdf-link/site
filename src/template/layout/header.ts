/* The header: the site's logo and title, linked to the homepage, and its
   navigation and search, in the <site-nav> component, in
   component/site-nav.ts. */
import { attributes, html, optional } from '../../utils/markup.ts'
import type { IPage, IReference, ISite } from '../../type/mod.ts'
import references from '../../utils/references.ts'
import search from '../element/search.ts'

export default function header(site: ISite, page: IPage) {
  // Defaults
  const items = references(site, site.headerNavigation)

  // Template
  return html`<header class="header">
      <a class="home" href="/">
        ${optional`<img src="${site.logo}" alt="" width="32" height="32">`}
        ${site.title}
      </a>
      ${items.length > 0 && navigation(site, items, page)}
    </header>`
}

function navigation(site: ISite, items: IReference[], page: IPage) {
  return html`<site-nav search>
        <nav class="nav" aria-label="Main">
          <ul>
            ${items.map(({ title, url }) => html`<li><a${attributes({ href: url, 'aria-current': page.url === url && 'page' })}>${title}</a></li>`)}
          </ul>
        </nav>
        ${search(site)}
      </site-nav>`
}
