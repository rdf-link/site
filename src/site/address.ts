/* Where the things of a site are: the addresses to link to, which are paths for those on the site. */
import { CollectionPage, type Author, type Collection, type Page } from '@rdf-link/object/page'
import { Reference, type Referenceable } from '@rdf-link/object/resource'
import type { Site } from '@rdf-link/object/site'
import { FILE } from '@rdf-link/vocabulary'
import { fileUrl, pageUrl } from '../utils/url.ts'
import { as, isSame } from '../utils/thing.ts'

/* Of a page, or of what a reference is to. Only one to a place in the page, such as #body, has one in
   the homepage: see utils/url.ts */
export const addressOf = (to: Referenceable, site: Site): string => site.local((to instanceof Reference && to.target) || to.value).replace(/^\/(?=#)/, '')

/* What a name in Markdown leads to: the reference of that name after link:, or the page with that
   identifier, or address. None for what the site doesn't have */
export function linkedBy(name: string, site: Site): Referenceable | undefined {
  if (!name.startsWith('link:')) return site.page(pageUrl(name))
  return [...site.references].find(({ identifier }) => identifier === name.slice('link:'.length))
}

/* The versions before the current one, from the latest, or before a page that is itself a version */
export function priorVersionsOf({ priorVersions, versionHistory, versions }: Page): Page[] {
  /* A copy, as a list in RDF has its last item at -1 */
  return versionHistory ? [...versionHistory].slice(1) : [...versions, ...priorVersions]
}

/* The address of the page that shows a collection, or of the place that an author, or a series, has on
   the page of a collection that it is in. Undefined without that page */
export function placeOf(thing: Author | Collection, site: Site): string | undefined {
  const shown = [...site.pages].flatMap((page) => {
    const { collection } = as(CollectionPage, page)
    return collection ? [{ page, collection }] : []
  })
  const own = shown.find(({ collection }) => isSame(collection, thing))
  if (own) return own.page.url
  const listing = shown.find(({ collection }) => [...collection.members].some((member) => isSame(member, thing)))
  return listing && `${listing.page.url}#${thing.identifier}`
}

/* Of the file of a page in a format, by its extension. Every page has an address */
export const fileOf = ({ url }: Page, extension: string): string => fileUrl(url!, extension)

/* The pages that a reader can open: those that are HTML, rather than such as the sitemap */
export const pagesOf = (site: Site): Page[] => [...site.pages].filter(({ formats }) => [...formats].some(({ value }) => value === FILE.Html))
