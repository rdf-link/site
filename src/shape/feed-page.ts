import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* The Atom feed, in feed in config.yml: the latest pages of its collections. Unlike
   any other collection page, it can have several */
export const FeedPage = {
  class: PAGE.FeedPage,
  subClassOf: 'CollectionPage',
  property: {
    collection: { path: PAGE.collection, label: 'collection', class: 'Collection' },
  },
} as const satisfies IDefaultTypeEntry
