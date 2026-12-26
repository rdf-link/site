import type { ICollection, ISeries } from './i_collection.ts'
import type { ILink } from './i_link.ts'
import type { Markup } from '../utils/markup.ts'
import type { IFrontMatter, IPage, OneOrMore } from './i_page.ts'
import type { IType } from './i_type.ts'

/* The site's own properties, as written in config.md: terms of the site
   ontology, https://ns.rdf.link/site/, with the same names */
export interface IConfig {
  author?: string | null
  codeLicense?: string | null
  copyrightNotice?: string | null
  defaults?: IDefaults[] | null
  description?: string | null
  /* The crawlers that robots.txt asks to stay away, by the names they go by */
  disallowedUserAgent?: OneOrMore<string> | null
  /* The icon of browser tabs */
  favicon?: string | null
  /* The properties of the feed, over those in template/defaults/feed.xml.ts. Left
     empty, there is none */
  feed?: Omit<IFrontMatter, 'type'> | null
  footerNavigation?: string[] | null
  headerNavigation?: string[] | null
  image?: string | null
  imageDescription?: string | null
  logo?: string | null
  /* The properties of the page shown for a missing address, over those that
     every site has, in template/defaults/not-found.ts. Its links are its related ones */
  notFoundPage?: IFrontMatter | null
  repository?: string | null
  /* The properties of robots.txt, as for the feed */
  robots?: Omit<IFrontMatter, 'type'> | null
  /* What the search window can filter pages by, in order */
  searchFilter?: SearchFilter[] | null
  stylesheet?: OneOrMore<string> | null
  themeColor?: string | null
  title: string
  /* The icon of the site on a device's home screen: 180 pixels square */
  touchIcon?: string | null
  url: string
}

/* The properties of pages that search can filter by, terms of the page
   ontology, but for type, which is RDF's own. Every page has a type, and the
   others are in its colophon, if it has one */
export type SearchFilter = 'author' | 'dateIssued' | 'dateModified' | 'priorVersion' | 'series' | 'status' | 'tag' | 'type' | 'version'

/* The properties of the pages that don't set them: of one type, or of every
   type without a pageType */
export interface IDefaults extends Omit<IFrontMatter, 'type' | 'url'> {
  pageType?: string | null
}

/* An author, with the name of its entry in data/author.yml as its id */
export interface IAuthor {
  id: string
  /* On the page that lists authors, if there is one */
  url: string | undefined
  authorName: string
  authorPicture?: string | null
  authorBio?: Markup
}

/* A series that a page is in, with the page's position in it, from 1 */
export interface ISeriesPart extends ISeries {
  position: number
}

/* The site that templates get */
export interface ISite extends Omit<IConfig, 'feed' | 'notFoundPage' | 'robots'> {
  /* Every page, with the three below */
  pages: IPage[]
  /* Those left out: with published: false, or in prod, with a dateIssued in the
     future */
  unpublished: IPage[]
  feed: IPage | undefined
  notFoundPage: IPage
  robots: IPage | undefined
  /* The pages of type Article, newest first, then those without a date */
  articles: IPage[]
  authors: IAuthor[]
  series: ISeries[]
  /* By name: those that every site has, and those of data/link.yml */
  links: Record<string, ILink>
  /* Those of data/link.yml alone, without what it changes in the others */
  ownLinks: ILink[]

  /* The page at an address, such as /articles */
  page(url: string): IPage | undefined
  /* A collection, or a series, by its name */
  collection(name: string): ICollection | ISeries | undefined
  /* A declared type, by its name, such as Documentation or one of the site's own */
  type(name: string): IType | undefined
  findAuthor(id: string | null | undefined): IAuthor | undefined
  /* Every series a page is in, in the order of data/page-series.yml */
  seriesOf(page: IPage): ISeriesPart[]
  /* What a reference names: the address of a page on this site, or the
     name or address of one of the links, such as top or #body. Undefined when
     there is none */
  reference(name: string): ILink | undefined
}
