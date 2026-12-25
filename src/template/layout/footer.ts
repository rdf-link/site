/* The footer: its navigation, as icons, then the copyright notice and the
   licence of the code. */
import { attributes, html, join, optional } from '../../utils/markup.ts'
import type { IReference, ISite } from '../../type/mod.ts'
import references from '../../utils/references.ts'

export default function footer(site: ISite) {
  // Defaults
  const items = references(site, site.footerNavigation)
  const [license] = references(site, site.codeLicense)
  const codeLicense = license && html`Code under <a href="${license.url}">${license.title}</a>`
  const notice = join([site.copyrightNotice, codeLicense], ' · ')

  // Template
  return html`<footer class="footer">
      ${items.length > 0 && navigation(items)}
      ${optional`<p class="notice">${notice}</p>`}
    </footer>`
}

function navigation(items: IReference[]) {
  return html`<nav class="social-nav">
        <ul>
          ${items.map(navigationItem)}
        </ul>
      </nav>`
}

function navigationItem({ title, url, icon }: IReference) {
  // Defaults
  const backToTop = url === '#body' && 'back-to-top'

  // Template
  return html`<li${attributes({ class: backToTop })}>
            <a href="${url}" title="${title}" aria-label="${title}">
              ${icon ? html`<svg class="icon" aria-hidden="true"><use href="${icon}"></use></svg>` : title}
            </a>
          </li>`
}
