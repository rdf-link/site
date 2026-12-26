/* The robots.txt file: the crawlers that may visit the site, those that it asks to
   stay away, and the sitemap's address. Without any that may, every crawler
   can, unless * is asked to stay away. */
import { list } from '../../utils/list.ts'
import { absoluteUrl } from '../../utils/url.ts'
import type { IPage, ISite, IUserAgents } from '../../type/mod.ts'
import { SITEMAP } from './sitemap.xml.ts'

export default function robots(site: ISite, page: IPage & IUserAgents): string {
  // Defaults
  const disallowed = list(page.disallowedUserAgent)
  const named = list(page.allowedUserAgent)
  const allowed = named.length > 0 || disallowed.includes('*') ? named : ['*']
  const sitemapUrl = absoluteUrl(site.url, SITEMAP.url)

  // Template
  return [
    rule(allowed, 'Allow: /'),
    rule(disallowed, 'Disallow: /'),
    `Sitemap: ${sitemapUrl}`,
  ].filter(Boolean).join('\n\n')
}

const rule = (names: string[], what: string) => names.length > 0 && [...names.map((name) => `User-agent: ${name}`), what].join('\n')
