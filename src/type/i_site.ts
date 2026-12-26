import type { ICollection, ISeries } from './i_collection.ts'
import type { IFile } from './i_file.ts'
import type { ILink } from './i_link.ts'
import type { Markup } from '../utils/markup.ts'
import type { ByLanguage, IContribution, IFrontMatter, InLanguage, IPage, IUserAgents, OneOrMore, TextName } from './i_page.ts'
import type { IType } from './i_type.ts'

/* The site's own properties, as written in config.md: terms of the site
   ontology, https://ns.rdf.link/site/, with the same names */
export interface IConfig {
  author?: OneOrMore<string> | null
  codeLicense?: string | null
  copyrightNotice?: string | null
  defaults?: OneOrMore<IDefaults> | null
  description?: ByLanguage | null | undefined
  /* The icon of browser tabs */
  favicon?: string | null
  /* The properties of the feed, over those in config/config.yml. Left
     empty, there is none */
  feed?: Omit<IFrontMatter, 'type'> | null
  footerNavigation?: OneOrMore<string> | null
  headerNavigation?: OneOrMore<string> | null
  image?: string | null
  imageDescription?: ByLanguage | null | undefined
  logo?: string | null
  /* The properties of the page shown for a missing address, over those in
     config/config.yml. Its links are its related ones */
  notFoundPage?: IFrontMatter | null
  repository?: string | null
  /* The properties of robots.txt, as for the feed */
  robots?: (Omit<IFrontMatter, 'type'> & IUserAgents) | null
  /* What the search window can filter pages by, in order: names, or what each is
     called, by name. One left empty has its default, in config/search-filter.yml */
  searchFilter?: OneOrMore<SearchFilter> | Partial<Record<SearchFilter, string | null>> | null
  stylesheet?: OneOrMore<string> | null
  themeColor?: string | null
  title: ByLanguage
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
  /* References, as in ISite's reference */
  authorLink?: OneOrMore<string> | null
  /* What has them as an author, newest page first */
  authorOf: IAuthored[]
}

/* A page, or a contribution to it */
export interface IAuthored {
  page: IPage
  contribution?: IContribution
}

/* A series that a page is in, with the page's position in it, from 1 */
export interface ISeriesPart extends ISeries {
  position: number
}

/* The site that templates get, with its texts in the language of the page that is
   rendered, or else of the homepage */
export interface ISite extends Omit<InLanguage<IConfig>, 'feed' | 'notFoundPage' | 'robots'> {
  /* Every page, with the three below */
  pages: IPage[]
  /* Those left out: with published: false, or in prod, with a dateIssued in the
     future */
  unpublished: IPage[]
  feed: IPage | undefined
  notFoundPage: IPage
  robots: (IPage & IUserAgents) | undefined
  /* The pages of type Article, newest first, then those without a date */
  articles: IPage[]
  authors: IAuthor[]
  series: ISeries[]
  /* The site's own files, in its asset folder, by address */
  assets: IFile[]
  /* By name: those that every site has, and those of data/link.yml */
  links: Record<string, ILink>
  /* Those of data/link.yml alone, without what it changes in the others */
  ownLinks: ILink[]

  /* Its texts as written, which can be in several languages */
  texts: Pick<IConfig, TextName>
  /* Its texts in a language, or else in the closest there is */
  textsIn(language: string | null | undefined): Pick<ISite, TextName>
  /* The page at an address, such as /articles */
  page(url: string): IPage | undefined
  /* Every collection, then every series */
  collections: (ICollection | ISeries)[]
  /* A collection, or a series, by its name */
  collection(name: string): ICollection | ISeries | undefined
  /* A declared type, by its name, such as Documentation or one of the site's own */
  type(name: string): IType | undefined
  findAuthor(id: string): IAuthor | undefined
  /* Every series a page is in, in the order of data/page-series.yml */
  seriesOf(page: IPage): ISeriesPart[]
  /* What a reference names: the address of a page on this site, or the
     name or address of one of the links, such as top or #body. Undefined when
     there is none */
  reference(name: string): ILink | undefined
}
