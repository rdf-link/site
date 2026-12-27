/* The footer: its navigation, as icons, then the copyright notice and the
   licence of the code. */
import { Link, type Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { attributes, html, join, optional } from '../../utils/markup.ts'
import { navigationLink } from '../element/link-list.ts'

export default function footer(site: Website, page: Page) {
  // Defaults
  const items = (site.footerNavigation ?? []).map((item) => navigationLink(site, page, item))
  const license = site.codeLicense && navigationLink(site, page, new Link(site.codeLicense, site.dataset, site.factory))
  const codeLicense = license && html`Code under <a href="${license.url}">${license.title}</a>`
  const notice = join([site.copyrightNotice, codeLicense], ' · ')

  // Template
  return html`<footer class="footer">
      ${items.length > 0 && navigation(items)}
      ${optional`<p class="notice">${notice}</p>`}
    </footer>`
}

function navigation(items: ReturnType<typeof navigationLink>[]) {
  return html`<nav class="social-nav">
        <ul>
          ${items.map(navigationItem)}
        </ul>
      </nav>`
}

function navigationItem({ title, url, icon }: ReturnType<typeof navigationLink>) {
  // Defaults
  const backToTop = url === '#body' && 'back-to-top'

  // Template
  return html`<li${attributes({ class: backToTop })}>
            <a href="${url}" title="${title}" aria-label="${title}">
              ${icon ? html`<svg class="icon" aria-hidden="true"><use href="${icon}"></use></svg>` : title}
            </a>
          </li>`
}
