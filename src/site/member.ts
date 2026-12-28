/* What the members of a collection can be: what several are called, and their order in lists, as
   RDF has none. How each shows is in template/element/member.ts. */
import { PAGE, RESOURCE } from '@rdf-link/vocabulary'
import { byDateCreated, byDateIssued, byName, byTitle } from '../utils/order.ts'

export interface IMemberKind {
  /* Their class, unless it is one of the site's own */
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

/* Those of every site, by class */
export const MEMBER_KINDS: ReadonlyMap<string, IMemberKind> = new Map(([
  { ...PAGES, type: PAGE.Article, plural: 'articles' },
  { type: PAGE.Author, plural: 'authors', compare: byName },
  { ...PAGES, type: PAGE.CollectionPage, plural: 'collection pages' },
  { ...PAGES, type: PAGE.Documentation },
  { type: RESOURCE.ExternalReference, plural: 'references', compare: byDateCreated },
  { type: RESOURCE.InternalReference, plural: 'references', compare: byDateCreated },
  { ...PAGES, type: PAGE.Page, plural: 'pages' },
  { type: PAGE.PageSeries, plural: 'series', compare: byTitle },
] satisfies IMemberKind[]).map((kind) => [kind.type, kind]))
