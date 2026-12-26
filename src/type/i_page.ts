import type { Markup } from '../utils/markup.ts'

/* One value, or a list of them */
export type OneOrMore<Value> = Value | Value[]

/* A text, or one for each language, by its tag, such as { en: Hello, fr: Bonjour } */
export type ByLanguage = string | Record<string, string>

/* The properties of a page, or a site, with such texts */
export type TextName = 'title' | 'description' | 'imageDescription'

/* The same, with those texts in one language */
export type InLanguage<Thing> = { [Name in keyof Thing]: Name extends TextName ? Exclude<Thing[Name], Record<string, string>> : Thing[Name] }

/* What someone other than its author did for a page, such as a review */
export interface IContribution {
  /* The name of an entry in data/author.yml */
  author: string
  description: string
}

/* What robots.txt says: the crawlers that may visit the site, and those that it asks
   to stay away, by the names they go by, or * for all the others */
export interface IUserAgents {
  /* * by default, unless that is disallowed */
  allowedUserAgent?: OneOrMore<string> | null
  disallowedUserAgent?: OneOrMore<string> | null
}

/* A page's properties, as written in its front matter: terms of the page
   ontology, https://ns.rdf.link/page/, with the same names. One left empty is
   null, which turns its default off. Dates are text, such as 2026-12-21 or
   2026-12-21T16:30:00Z. */
export interface IFrontMatter {
  about?: OneOrMore<string> | null
  author?: OneOrMore<string> | null
  citation?: OneOrMore<string> | null
  /* What a page of type CollectionPage shows: a collection or a series, by name.
     The feed can have several */
  collection?: OneOrMore<string> | null
  contribution?: OneOrMore<IContribution> | null
  dateCreated?: string | null
  dateIssued?: string | null
  dateModified?: string | null
  description?: ByLanguage | null
  /* The formats it is available in, by extension: html alone, without it */
  format?: OneOrMore<string> | null
  headingStyle?: 'Numbered' | null
  image?: string | null
  imageDescription?: ByLanguage | null
  inFeed?: boolean | null
  inSearch?: boolean | null
  inSitemap?: boolean | null
  isReplacedBy?: string | null
  language?: string | null
  outlineMaxLevel?: number | null
  outlineMinLevel?: number | null
  /* How many members a page of type CollectionPage shows at a time: all, without it */
  pageSize?: number | null
  parent?: OneOrMore<string> | null
  priorVersion?: OneOrMore<string | { version?: string, url: string }> | null
  /* With false, the page is left out of the site */
  published?: boolean | null
  related?: OneOrMore<string> | null
  script?: OneOrMore<string> | null
  status?: 'Draft' | 'Stable' | 'Archived' | null
  tag?: OneOrMore<string> | null
  title?: ByLanguage | null
  translation?: OneOrMore<{ language: string, url: string }> | null
  type?: string
  url?: string
  version?: string | null
}

/* A page of the site, with its defaults, its texts in its language, and its
   rendered Markdown. A page of
   type CollectionPage has its members after it, and the one for missing
   addresses has none: a template writes them */
export interface IPage extends InLanguage<IFrontMatter> {
  type: string
  url: string
  content?: Markup
  /* Its Markdown file as written, with its front matter. A default page has none */
  source?: string
  /* Its texts as written, which can be in several languages */
  texts?: { [Name in TextName]?: ByLanguage | null | undefined }
}
