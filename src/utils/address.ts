/* The full addresses of what isn't a page itself, but has a place in one. Structured data
   and Turtle both have them. */
import type { IAuthor, ICollection, ISeries, ISite } from '../type/mod.ts'
import { absoluteUrl } from './url.ts'

export const websiteId = (site: ISite) => absoluteUrl(site.url, '/#website')

/* On the homepage when no page lists them */
export const authorId = (site: ISite, { id, url }: IAuthor) => absoluteUrl(site.url, url ?? `/#author-${id}`)

/* Never that of a page alone, as a series is not one */
export const seriesId = (site: ISite, { id, url }: ISeries) => absoluteUrl(site.url, url?.includes('#') ? url : `${url ?? '/'}#series-${id}`)

export const collectionId = (site: ISite, collection: ICollection | ISeries) => ('pages' in collection
  ? seriesId(site, collection) : absoluteUrl(site.url, `${collection.url ?? '/'}#collection-${collection.id}`))
