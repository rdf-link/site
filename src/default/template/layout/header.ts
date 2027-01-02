/* The header: the site's logo and title, linked to the homepage, and its
   navigation and search, in the <site-nav> component, in
   asset/js/site-nav.ts. */
import type { Referenceable } from '../../../object/resource/mod.ts'
import { html, optional } from '../../../utils/markup.ts'
import search from '../element/search.ts'
import { anchor, link, linkTo, type View } from '../../../view/mod.ts'

export default function header(view: View) {
  // Defaults
  const { site, text } = view
  const items = [...site.headerNavigation ?? []]
  const logo = site.logo && site.local(site.logo.value)

  // Template
  return html`<header class="header">
      ${anchor(html`
        ${optional`<img src="${logo}" alt="" width="32" height="32">`}
        ${text(site.title)}
      `, '/', { class: 'home' })}
      ${items.length > 0 && navigation(items, view)}
    </header>`
}

function navigation(items: Referenceable[], view: View) {
  return html`<site-nav search>
        <nav class="nav" aria-label="Main">
          <ul>
            ${items.map((item) => html`<li>${link(item, view, { attributes: { 'aria-current': linkTo(item, view).url === view.page.url && 'page' } })}</li>`)}
          </ul>
        </nav>
        ${search(view)}
      </site-nav>`
}
