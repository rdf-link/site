/* The header: the site's logo and title, linked to the homepage, and its
   navigation and search, in the <site-nav> component, in
   component/site-nav.ts. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { textIn } from '../../utils/language.ts'
import { attributes, html, optional } from '../../utils/markup.ts'
import { navigationLink } from '../element/link-list.ts'
import search from '../element/search.ts'

export default function header(site: Website, page: Page) {
  // Defaults
  const items = (site.headerNavigation ?? []).map((item) => navigationLink(site, page, item))
  const logo = site.logo && site.local(site.logo.value)

  // Template
  return html`<header class="header">
      <a class="home" href="/">
        ${optional`<img src="${logo}" alt="" width="32" height="32">`}
        ${textIn(site.title, page.languageTag)}
      </a>
      ${items.length > 0 && navigation(site, items, page)}
    </header>`
}

function navigation(site: Website, items: ReturnType<typeof navigationLink>[], page: Page) {
  return html`<site-nav search>
        <nav class="nav" aria-label="Main">
          <ul>
            ${items.map(({ title, url }) => html`<li><a${attributes({ href: url, 'aria-current': page.url === url && 'page' })}>${title}</a></li>`)}
          </ul>
        </nav>
        ${search(site)}
      </site-nav>`
}
