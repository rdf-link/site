import { SITE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'
import { FULL_ADDRESS } from './pattern.ts'

/* A site, in its config.yml. Its pages in config.yml have what any page can, but for
   what is fixed, such as the address of robots.txt: see content/check.ts */
export const Site = {
  class: SITE.Site,
  property: {
    title: { path: SITE.title, label: 'title', datatype: 'LangString', uniqueLang: true, minCount: 1 },
    description: { path: SITE.description, label: 'description', datatype: 'LangString', uniqueLang: true },
    url: {
      path: SITE.url,
      label: 'URL',
      datatype: 'Url',
      pattern: String.raw`^https?://\S*[^\s/]$`,
      message: 'a full address without a / at its end, such as https://example.org',
      minCount: 1,
      maxCount: 1,
    },
    author: { path: SITE.author, label: 'author', class: 'Author' },
    copyrightNotice: { path: SITE.copyrightNotice, label: 'copyright notice', datatype: 'Text', maxCount: 1 },
    codeLicense: { path: SITE.codeLicense, label: 'code licence', class: 'Link', maxCount: 1 },
    repository: { path: SITE.repository, label: 'repository', datatype: 'Url', ...FULL_ADDRESS, maxCount: 1 },
    image: { path: SITE.image, label: 'image', datatype: 'File', maxCount: 1 },
    imageDescription: { path: SITE.imageDescription, label: 'image description', datatype: 'LangString', uniqueLang: true },
    logo: { path: SITE.logo, label: 'logo', datatype: 'File', maxCount: 1 },
    favicon: { path: SITE.favicon, label: 'favicon', datatype: 'File', maxCount: 1 },
    touchIcon: { path: SITE.touchIcon, label: 'touch icon', datatype: 'File', maxCount: 1 },
    themeColor: { path: SITE.themeColor, label: 'theme colour', datatype: 'Text', maxCount: 1 },
    stylesheet: { path: SITE.stylesheet, label: 'stylesheet', datatype: 'File' },
    headerNavigation: { path: SITE.headerNavigation, label: 'header navigation', class: 'Link' },
    footerNavigation: { path: SITE.footerNavigation, label: 'footer navigation', class: 'Link' },
    searchFilter: {
      path: SITE.searchFilter,
      label: 'search filter',
      datatype: 'Text',
      in: ['author', 'dateIssued', 'dateModified', 'priorVersion', 'series', 'status', 'tag', 'type', 'version'],
    },
    feed: { path: SITE.feed, label: 'feed', node: 'FeedPage', maxCount: 1 },
    robots: { path: SITE.robots, label: 'robots', node: 'RobotsPage', maxCount: 1 },
    pageDefaults: { path: SITE.pageDefaults, label: 'page defaults', node: 'PageDefaults', maxCount: 1 },
  },
} as const satisfies IDefaultTypeEntry
