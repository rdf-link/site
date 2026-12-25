/* The sitemap: every page, apart from those with inSitemap: false. */
import { lastChanged } from '../../utils/date.ts'
import { html, optional } from '../../utils/markup.ts'
import { absoluteUrl } from '../../utils/url.ts'
import type { IPage, ISite } from '../../type/mod.ts'

export const SITEMAP = { url: '/sitemap.xml' }

export default function sitemap(site: ISite) {
  // Defaults
  const pages = site.pages.filter((page) => page.inSitemap !== false)

  // Template
  return html`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${pages.map((page) => entry(site, page))}
</urlset>`
}

function entry(site: ISite, page: IPage) {
  // Defaults
  const url = absoluteUrl(site.url, page.url)
  const changed = lastChanged(page)?.slice(0, 10)

  // Template
  return html`<url>
    <loc>${url}</loc>
    ${optional`<lastmod>${changed}</lastmod>`}
  </url>`
}
