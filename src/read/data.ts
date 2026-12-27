/* What a site's files say, as plain data: as read, then once checked and with its defaults. */
import type { Author, Collection, FeedPage, Link, OwnType, Page, PageDefaults, PageSeries, RobotsPage, Site } from '../shape/mod.ts'
import type { ByLanguage } from '../utils/language.ts'
import type { OneOrMore } from '../utils/list.ts'

/* The files of a site, as read. Entries are by name, and pages by file */
export interface ISiteFiles {
  config: unknown
  author: unknown
  collection: unknown
  link: unknown
  series: unknown
  /* The site's own data files, by file */
  own: Record<string, unknown>
  /* The site's own types, by file, without its extension */
  types: Record<string, unknown>
  /* What the site's templates export by default, by file */
  templates: Record<string, unknown>
  /* What its files of the object folder export by default, by file */
  objects: Record<string, unknown>
  /* The addresses of those of the asset folder, such as /img/photo.jpg */
  assets: string[]
  pages: { file: string, url: unknown, data: unknown, body: string, text: string }[]
}

/* As written in config.yml, and in the data folder */
export type IConfig = typeof Site.written
export type IPageDefaults = typeof PageDefaults.written
export type IAuthorEntry = typeof Author.written
export type ICollectionEntry = typeof Collection.written
export type ILinkEntry = typeof Link.written
export type ISeriesEntry = typeof PageSeries.written

/* As written at the top of a page, or for the feed and robots.txt */
type IWrittenPage = Omit<ReturnType<typeof Page.partial>['written'], 'collection' | 'format'>
  & Partial<Pick<typeof RobotsPage.written, 'allowedUserAgent' | 'disallowedUserAgent'>>

/* A page's properties, as written in its front matter. One left empty is null, which turns its
   default off. Dates are text, such as 2026-12-21 or 2026-12-21T16:30:00Z. */
export interface IFrontMatter extends IWrittenPage {
  /* The feed can have several */
  collection?: OneOrMore<string> | null | undefined
  /* The feed and robots.txt have others than those of a page */
  format?: OneOrMore<string> | null | undefined
}

/* A page of the site, with its defaults */
export interface IPageData extends Omit<IFrontMatter, 'type' | 'url'> {
  type: string
  url: string
  /* Its Markdown. A default page has none */
  body?: string
  /* The whole of its file, with its front matter */
  source?: string
}

/* A link of the site, with the title of its page when it has none of its own */
export interface ILinkData extends Omit<ILinkEntry, 'title'> {
  title: ByLanguage
  /* In data/link.yml, rather than one that every site has */
  isOwn: boolean
}

type ConfigPage<Written> = Written & { url: string }

/* The configuration of a site, with the defaults. It can do without a feed and robots.txt */
export type IFullConfig = Omit<IConfig, 'feed' | 'robots'> & {
  feed: ConfigPage<typeof FeedPage.written> | null
  robots: ConfigPage<typeof RobotsPage.written> | null
}

/* A site as its files say it, checked, and with its defaults: what its RDF is written
   from. Things refer to each other by name, or address, as they do in the files */
export interface ISiteData {
  config: IFullConfig
  /* Every page that is published, with the feed, robots.txt and the 404 page */
  pages: IPageData[]
  /* Those left out: with published: false, or in prod, with a dateIssued in the
     future */
  unpublished: IPageData[]
  /* The rest by name */
  authors: Record<string, IAuthorEntry>
  collections: Record<string, ICollectionEntry>
  links: Record<string, ILinkData>
  series: Record<string, ISeriesEntry>
  /* The entries of each collection of the site's own data */
  entries: Record<string, Record<string, object>>
  /* The site's own types, by name, such as MusicEvent */
  types: Record<string, OwnType>
  /* What the site's templates export, by name */
  templates: Record<string, unknown>
  /* The addresses of the files in its asset folder */
  assets: string[]
}


/* prod leaves out the pages with a dateIssued in the future, and dev has them.
   Both leave out those with published: false */
export type Mode = 'dev' | 'prod'
