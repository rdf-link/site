import type { Markup } from '../utils/markup.ts'

/* One value, or a list of them */
export type OneOrMore<Value> = Value | Value[]

/* A page's properties, as written in its front matter: terms of the page
   ontology, https://ns.rdf.link/page/, with the same names. One left empty is
   null, which turns its default off. Dates are text, such as 2026-12-21 or
   2026-12-21T16:30:00Z. */
export interface IFrontMatter {
  about?: OneOrMore<string> | null
  author?: string | null
  citation?: OneOrMore<string> | null
  /* What a page of type CollectionPage shows: a collection or a series, by name.
     The feed can have several */
  collection?: OneOrMore<string> | null
  contribution?: OneOrMore<{ author: string, description: string }> | null
  dateCreated?: string | null
  dateIssued?: string | null
  dateModified?: string | null
  description?: string | null
  headingStyle?: 'Numbered' | null
  image?: string | null
  imageDescription?: string | null
  inFeed?: boolean | null
  inSearch?: boolean | null
  inSitemap?: boolean | null
  isReplacedBy?: string | null
  language?: string | null
  outlineMaxLevel?: number | null
  outlineMinLevel?: number | null
  /* How many members a page of type CollectionPage shows at a time: all, without it */
  pageSize?: number | null
  parent?: string[] | null
  priorVersion?: OneOrMore<string | { version?: string, url: string }> | null
  /* With false, the page is left out of the site */
  published?: boolean | null
  related?: OneOrMore<string> | null
  script?: OneOrMore<string> | null
  status?: 'Draft' | 'Stable' | 'Archived' | null
  tag?: OneOrMore<string> | null
  title?: string | null
  translation?: OneOrMore<{ language: string, url: string }> | null
  type?: string
  url?: string
  version?: string | null
}

/* A page of the site, with its defaults and its rendered Markdown. A page of
   type CollectionPage has its members after it, and the one for missing
   addresses has none: a template writes them */
export interface IPage extends IFrontMatter {
  type: string
  url: string
  content?: Markup
}
