/* What a site can have in its config.yml. */
import { Site as SiteObject } from '@rdf-link/object/site'
import { SITE } from '@rdf-link/vocabulary'
import { FeedPage, PageDefaults, RobotsPage } from './page.ts'
import { many, optional, ordered, required } from './property.ts'
import { Shape } from './shape.ts'
import { AuthorNamed, FileAt, filters, FullAddress, nested, NavigationTo, PerLanguage, Reference, SiteAddress, SiteFile, Text } from './value.ts'

export const Site = new Shape(SiteObject, SITE.Site, {
  title: required(SITE.title, PerLanguage),
  description: optional(SITE.description, PerLanguage),
  url: required(SITE.url, SiteAddress),
  author: many(SITE.author, AuthorNamed, 'authors'),
  copyrightNotice: optional(SITE.copyrightNotice, Text),
  codeLicense: optional(SITE.codeLicense, Reference),
  repository: optional(SITE.repository, FullAddress),

  /* How it looks */
  image: optional(SITE.image, FileAt),
  imageDescription: optional(SITE.imageDescription, PerLanguage),
  logo: optional(SITE.logo, SiteFile),
  favicon: optional(SITE.favicon, SiteFile),
  touchIcon: optional(SITE.touchIcon, SiteFile),
  themeColor: optional(SITE.themeColor, Text),
  stylesheet: many(SITE.stylesheet, SiteFile, 'stylesheets'),

  /* How it is found */
  headerNavigation: ordered(SITE.headerNavigation, NavigationTo),
  footerNavigation: ordered(SITE.footerNavigation, NavigationTo),
  searchFilter: ordered(SITE.searchFilter, filters('author', 'dateIssued', 'dateModified', 'priorVersion', 'series', 'status', 'tag', 'type', 'version'), 'searchFilters'),

  /* Written with the pages, but for the defaults */
  feed: optional(SITE.feed, nested(FeedPage), null),
  robots: optional(SITE.robots, nested(RobotsPage), null),
  pageDefaults: optional(SITE.pageDefaults, nested(PageDefaults)),
})
