/* The header: the site's logo and title, linked to the homepage, and its
   navigation and search, in the <site-nav> component, in
   component/site-nav.ts. */
import { attributes, html, optional } from '../../utils/markup.ts'
import { navigationLink } from '../element/link-list.ts'
import search from '../element/search.ts'
import type { View } from '../view.ts'

export default function header(view: View) {
  // Defaults
  const { site, text } = view
  const items = (site.headerNavigation ?? []).map((item) => navigationLink(item, view))
  const logo = site.logo && site.local(site.logo.value)

  // Template
  return html`<header class="header">
      <a class="home" href="/">
        ${optional`<img src="${logo}" alt="" width="32" height="32">`}
        ${text(site.title)}
      </a>
      ${items.length > 0 && navigation(items, view)}
    </header>`
}

function navigation(items: ReturnType<typeof navigationLink>[], view: View) {
  return html`<site-nav search>
        <nav class="nav" aria-label="Main">
          <ul>
            ${items.map(({ title, url }) => html`<li><a${attributes({ href: url, 'aria-current': view.page.url === url && 'page' })}>${title}</a></li>`)}
          </ul>
        </nav>
        ${search(view)}
      </site-nav>`
}
