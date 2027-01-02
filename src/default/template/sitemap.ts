/* The sitemap: every page, apart from those with inSitemap: false. */
import type { Page } from '../../object/page/mod.ts'
import { pagesOf } from '../../site/mod.ts'
import { html, optional } from '../../utils/markup.ts'
import { lastChanged } from '../../utils/order.ts'
import type { View } from '../../view/mod.ts'

export default function sitemap(_page: Page, { site }: View) {
  // Defaults
  const pages = pagesOf(site).filter((page) => page.inSitemap !== false).sort((a, b) => a.value.localeCompare(b.value, 'en'))

  // Template
  return html`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${pages.map((page) => html`<url>
    <loc>${page.value}</loc>
    ${optional`<lastmod>${lastChanged(page)?.text.slice(0, 10)}</lastmod>`}
  </url>`)}
</urlset>`
}
