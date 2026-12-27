import type { Author } from '../shape/author.ts'
import type { PageDefaults } from '../shape/page-defaults.ts'
import type { Site } from '../shape/site.ts'
import type { IFullConfig } from '../config/mod.ts'
import type { ICollectionEntry, IEntry, ISeriesEntry } from './i_collection.ts'
import type { ILinkEntry } from './i_link.ts'
import type { ByLanguage, IFrontMatter, IPageData, IUserAgents, OneOrMore } from './i_page.ts'
import type { IType, ITypeTemplate } from './i_type.ts'
import type { IPartlyWritten, IWritten } from './i_written.ts'

/* The site's own properties, as written in config.yml: terms of the site
   ontology, https://ns.rdf.link/site/, with the same names */
export interface IConfig extends Omit<IWritten<typeof Site>, 'searchFilter'> {
  /* The properties of the feed, over those in config/config.yml. Left
     empty, there is none */
  feed?: Omit<IFrontMatter, 'type'> | null
  /* What pages have when they don't set it */
  pageDefaults?: IPageDefaults | null
  /* The properties of robots.txt, as for the feed */
  robots?: (Omit<IFrontMatter, 'type'> & IUserAgents) | null
  /* What the search window can filter pages by, in order: names, or what each is
     called, by name. One left empty has its default, in config/search-filter.yml */
  searchFilter?: OneOrMore<SearchFilter> | Partial<Record<SearchFilter, string | null>> | null
}

/* The properties of pages that search can filter by, terms of the page
   ontology, but for type, which is RDF's own. Every page has a type, and the
   others are in its colophon, if it has one */
export type SearchFilter = typeof Site.property.searchFilter.in[number]

type DefaultValues = Omit<IFrontMatter, 'type' | 'url'>

/* The properties of every page that doesn't set them, and those that replace them for some */
export interface IPageDefaults extends DefaultValues {
  override?: OneOrMore<IOverride> | null
}

/* With at least one target: types of page, by name, or pages, by address */
export interface IOverride extends DefaultValues, Omit<IPartlyWritten<typeof PageDefaults>, 'override'> {}

/* As written in data/author.yml */
export type IAuthorEntry = IWritten<typeof Author>

/* A link of the site, with the title of its page when it has none of its own */
export interface ILinkData extends Omit<ILinkEntry, 'title'> {
  title: ByLanguage
  /* In data/link.yml, rather than one that every site has */
  isOwn: boolean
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
  entries: Record<string, Record<string, IEntry>>
  /* The site's own types, by name, such as MusicEvent */
  types: Record<string, IType>
  /* The site's templates, by name, for the pages that name one */
  templates: Record<string, ITypeTemplate>
  /* The addresses of the files in its asset folder */
  assets: string[]
}
