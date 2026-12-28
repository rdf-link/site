/* The footer: its navigation, as icons, then the copyright notice and the
   licence of the code. */
import type { Referenceable } from '@rdf-link/object/resource'
import { attributes, html, join, optional } from '../../utils/markup.ts'
import { addressOf } from '../../site/mod.ts'
import link, { anchor } from '../element/link.ts'
import type { View } from '../view.ts'

export default function footer(view: View) {
  // Defaults
  const { site } = view
  const items = [...site.footerNavigation ?? []]
  /* By the reference to it, which has its title */
  const license = site.codeLicense && [...site.references].find(({ target }) => target === site.codeLicense)
  const codeLicense = site.codeLicense && html`Code under ${license ? link(license, view) : anchor(site.codeLicense, site.codeLicense)}`
  const notice = join([site.copyrightNotice, codeLicense], ' · ')

  // Template
  return html`<footer class="footer">
      ${items.length > 0 && navigation(items, view)}
      ${optional`<p class="notice">${notice}</p>`}
    </footer>`
}

function navigation(items: Referenceable[], view: View) {
  return html`<nav class="social-nav">
        <ul>
          ${items.map((item) => navigationItem(item, view))}
        </ul>
      </nav>`
}

function navigationItem(item: Referenceable, view: View) {
  // Defaults
  const backToTop = addressOf(item, view.site) === '#body' && 'back-to-top'

  // Template
  return html`<li${attributes({ class: backToTop })}>
            ${link(item, view, { asIcon: true })}
          </li>`
}
