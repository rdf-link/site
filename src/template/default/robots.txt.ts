/* The robots.txt file: the crawlers that may visit the site, those that it asks to
   stay away, and the sitemap's address. Without any that may, every crawler
   can, unless * is asked to stay away. */
import type { RobotsPage } from '@rdf-link/object/page'
import { SITEMAP } from '../../read/mod.ts'
import type { Website } from '../../site/mod.ts'

export default function robots(page: RobotsPage, site: Website): string {
  // Defaults
  const disallowed = [...page.disallowedUserAgents]
  const named = [...page.allowedUserAgents]
  const allowed = named.length > 0 || disallowed.includes('*') ? named : ['*']

  // Template
  return [
    rule(allowed, 'Allow: /'),
    rule(disallowed, 'Disallow: /'),
    `Sitemap: ${site.absolute(SITEMAP)}`,
  ].filter(Boolean).join('\n\n')
}

const rule = (names: string[], what: string) => names.length > 0 && [...names.map((name) => `User-agent: ${name}`), what].join('\n')
