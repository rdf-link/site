/* What the members of a collection can be: what several are called, and their order in lists, as
   RDF has none. How each shows is in template/element/member.ts. */
import { byDateIssued, byDateReferenced, byName, byTitle } from '../utils/order.ts'

export interface IMemberKind {
  /* The name of their type, unless they are of one of the site's own */
  type?: string
  isPage?: boolean
  /* Left out when the title of the collection says it */
  plural?: string
  compare: (a: any, b: any) => number
}

/* Of types of page, or of a series, which has an order of its own. Newest first */
export const PAGES: IMemberKind = { isPage: true, compare: byDateIssued }

/* Of the site's own data, in the order that they are written */
export const ENTRIES: IMemberKind = { compare: () => 0 }

/* Those of every site */
export const MEMBER_KINDS: readonly (IMemberKind & { type: string })[] = [
  { ...PAGES, type: 'Article', plural: 'articles' },
  { type: 'Author', plural: 'authors', compare: byName },
  { ...PAGES, type: 'CollectionPage', plural: 'collection pages' },
  { ...PAGES, type: 'Documentation' },
  { type: 'Link', plural: 'links', compare: byDateReferenced },
  { ...PAGES, type: 'Page', plural: 'pages' },
  { type: 'PageSeries', plural: 'series', compare: byTitle },
]

/* The types that a page can have, besides those of the site's own */
export const PAGE_TYPES = MEMBER_KINDS.filter(({ isPage }) => isPage).map(({ type }) => type)
