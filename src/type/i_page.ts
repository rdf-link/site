import type { PageContribution } from '../shape/page-contribution.ts'
import type { Page } from '../shape/page.ts'
import type { RobotsPage } from '../shape/robots-page.ts'
import type { IPartlyWritten, IWritten } from './i_written.ts'

/* One value, or a list of them */
export type OneOrMore<Value> = Value | Value[]

/* A text, or one for each language, by its tag, such as { en: Hello, fr: Bonjour } */
export type ByLanguage = string | Record<string, string>

/* What someone other than its author did for a page, such as a review */
export type IContribution = IWritten<typeof PageContribution>

/* What robots.txt says: the crawlers that may visit the site, and those that it asks
   to stay away, by the names they go by, or * for all the others. The first are * by
   default, unless that is disallowed */
export type IUserAgents = IWritten<typeof RobotsPage>

/* A page's properties, as written in its front matter: terms of the page
   ontology, https://ns.rdf.link/page/, with the same names. One left empty is
   null, which turns its default off. Dates are text, such as 2026-12-21 or
   2026-12-21T16:30:00Z. */
export interface IFrontMatter extends Omit<IPartlyWritten<typeof Page>, 'collection' | 'format' | 'type' | 'url'> {
  /* The feed can have several */
  collection?: OneOrMore<string> | null | undefined
  /* The feed and robots.txt have others than those of a page */
  format?: OneOrMore<string> | null | undefined
  type?: string
  url?: string
}

/* A page of the site as the site's files say it, with its defaults: what its RDF, and so
   the Page that templates get, is written from. The texts are as written, in one language
   or several */
export interface IPageData extends IFrontMatter {
  type: string
  url: string
  /* Its Markdown. A default page has none */
  body?: string
  /* The whole of its file, with its front matter */
  source?: string
}
