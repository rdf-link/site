/* The robots.txt file: the whole site is open to crawlers, apart from those
   that disallowedUserAgent names in config.md, and the sitemap's address. */
import { list } from '../../utils/list.ts'
import { absoluteUrl } from '../../utils/url.ts'
import type { IPage, ISite } from '../../type/mod.ts'
import { SITEMAP } from './sitemap.xml.ts'

/* The defaults of robots in config.md. Crawlers look for it at this address
   alone */
export const ROBOTS = {
  type: 'Page',
  url: '/robots.txt',
  title: 'Robots',
  inSearch: false,
  inSitemap: false,
} satisfies IPage

export default function robots(site: ISite): string {
  // Defaults
  const disallowed = list(site.disallowedUserAgent)
  const sitemapUrl = absoluteUrl(site.url, SITEMAP.url)

  // Template
  return [
    'User-agent: *\nAllow: /',
    disallowed.length > 0 && [...disallowed.map((name) => `User-agent: ${name}`), 'Disallow: /'].join('\n'),
    `Sitemap: ${sitemapUrl}`,
  ].filter(Boolean).join('\n\n')
}
