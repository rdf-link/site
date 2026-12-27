/* The full addresses of what a site has. What isn't a page itself has a place in one: that of
   the page that lists it, or shows it, or else the homepage. */
import { collectionPageUrl } from '../content/mod.ts'
import type { ISiteData } from '../type/mod.ts'
import { absoluteUrl } from '../utils/url.ts'

export function addresses(site: ISiteData) {
  const base = site.config.url
  /* Undefined without a page that shows it, which the feed is not */
  const shownAt = (name: string) => collectionPageUrl(site.pages, name)
  /* Where the page that lists some shows one of them, if there is such a page */
  const placeIn = (collection: string, name: string) => {
    const url = shownAt(collection)
    return url && `${url}#${name}`
  }

  return {
    base,
    /* On this site, for a link: undefined when no page shows it */
    authorPlace: (name: string) => placeIn('author', name),
    collectionPlace: (name: string) => shownAt(name) ?? (Object.hasOwn(site.series, name) ? placeIn('page-series', name) : undefined),
    website: absoluteUrl(base, '/#website'),
    /* Of a page, a file, or anything that is already one */
    of: (url: string) => absoluteUrl(base, url),
    author: (name: string) => absoluteUrl(base, placeIn('author', name) ?? `/#author-${name}`),
    /* Never that of a page alone, as a collection is not one */
    collection: (name: string) => {
      const url = shownAt(name)
      if (!Object.hasOwn(site.series, name)) return absoluteUrl(base, `${url ?? '/'}#collection-${name}`)
      return absoluteUrl(base, url ? `${url}#series-${name}` : placeIn('page-series', name) ?? `/#series-${name}`)
    },
    /* One to a page of this site is not that page, as it can have its own title and icon */
    link: (name: string) => {
      const { url } = site.links[name]!
      return /^https?:/.test(url) ? url : absoluteUrl(base, `/#link-${name}`)
    },
  }
}
