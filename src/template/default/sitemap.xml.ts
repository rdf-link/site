/* The sitemap: every page, apart from those with inSitemap: false. */
import type { Page } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { html, optional } from '../../utils/markup.ts'
import { lastChanged } from '../../utils/order.ts'

export default function sitemap(site: Website) {
  // Defaults
  const pages = [...site.pages, ...[site.feed, site.robots, site.notFoundPage].filter((page) => page !== undefined)]
    .filter((page) => page.inSitemap !== false)
    .sort((a, b) => a.value.localeCompare(b.value, 'en'))

  // Template
  return html`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${pages.map(entry)}
</urlset>`
}

function entry(page: Page) {
  // Defaults
  const changed = lastChanged(page)?.text.slice(0, 10)

  // Template
  return html`<url>
    <loc>${page.value}</loc>
    ${optional`<lastmod>${changed}</lastmod>`}
  </url>`
}
