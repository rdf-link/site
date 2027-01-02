/* The robots.txt file: the crawlers that may visit the site, those that it asks to
   stay away, and the sitemap's address. Without any that may, every crawler
   can, unless * is asked to stay away. */
import type { Page, RobotsPage } from '../../object/page/mod.ts'
import type { View } from '../../view/mod.ts'

export default function robots(page: Page, { report, site }: View): string {
  // Defaults
  const { allowedUserAgents, disallowedUserAgents } = page as RobotsPage
  const disallowed = [...disallowedUserAgents]
  const named = [...allowedUserAgents]
  const allowed = named.length > 0 || disallowed.includes('*') ? named : ['*']
  for (const name of named) if (disallowed.some((other) => other.toLowerCase() === name.toLowerCase())) report(`${name} is both an allowedUserAgent and a disallowedUserAgent`)
  /* None on a site that does without it */
  const sitemap = [...site.pages].find(({ template }) => template === 'sitemap')

  // Template
  return [
    rule(allowed, 'Allow: /'),
    rule(disallowed, 'Disallow: /'),
    sitemap && `Sitemap: ${sitemap.value}`,
  ].filter(Boolean).join('\n\n')
}

const rule = (names: string[], what: string) => names.length > 0 && [...names.map((name) => `User-agent: ${name}`), what].join('\n')
