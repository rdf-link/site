/* The collections that every site has, by their names in data/collection.yml,
   where a site can change them or, left empty, remove them, and the pages that
   show some of them. A page of the site's own that shows one of these
   collections replaces its default page. */
import type { ICollectionEntry, IPage } from '../../type/mod.ts'
import { ARTICLES } from './articles.ts'
import { AUTHORS } from './authors.ts'
import { SERIES } from './series.ts'

const COLLECTIONS: Record<string, ICollectionEntry> = {
  article: { title: 'Articles', memberType: 'Article' },
  author: { title: 'Authors', memberType: 'Author' },
  documentation: { title: 'Documentation', memberType: 'Documentation' },
  link: { title: 'Links', memberType: 'Link' },
  'page-series': { title: 'Series', memberType: 'PageSeries' },
}

const PAGES: IPage[] = [ARTICLES, AUTHORS, SERIES]

/* What says which collection a page shows */
type Shown = Pick<IPage, 'type' | 'url' | 'collection'>

/* A site's collections, by name: the defaults, and its own, each with the
   default's properties that it doesn't set */
export function collectionsOf(own: Record<string, Partial<ICollectionEntry> | null>): Record<string, Partial<ICollectionEntry>> {
  const collections: Record<string, Partial<ICollectionEntry>> = {}
  for (const [name, entry] of Object.entries({ ...COLLECTIONS, ...own })) if (entry) collections[name] = { ...COLLECTIONS[name], ...entry }
  return collections
}

/* The default of that name, which can be left empty */
export const defaultCollection = (name: string) => (Object.hasOwn(COLLECTIONS, name) ? COLLECTIONS[name] : undefined)

/* The address of the page that shows a collection: the first, if there are
   several */
export const collectionPageUrl = (pages: Shown[], name: string) =>
  pages.find(({ type, collection }) => type === 'CollectionPage' && collection === name)?.url

/* The default pages of a site's collections, without those it has its own for */
export const collectionPages = (own: Shown[], collections: Record<string, unknown>) =>
  PAGES.filter(({ collection }) => Object.hasOwn(collections, String(collection)) && !collectionPageUrl(own, String(collection)))
