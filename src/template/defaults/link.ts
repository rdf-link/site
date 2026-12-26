/* The links that every site has, by the names that references can use, and that
   data/link.yml can change or, left empty, remove. A link to a page has the
   page's title, unless it has its own. */
import { CONFIG } from '../../config/mod.ts'
import type { IConfig, ILinkEntry } from '../../type/mod.ts'
import { ARTICLES } from './articles.ts'
import { AUTHORS } from './authors.ts'
import { BOOKMARKS_PAGE } from './bookmarks.ts'
import { iconOf } from './icon.ts'
import { SERIES } from './series.ts'

/* The address of the page that shows a collection, by its name */
type UrlOf = (name: string) => string | undefined

function defaultLinks(config: IConfig, urlOf: UrlOf): Record<string, ILinkEntry> {
  const isOnGitHub = String(config.repository).startsWith('https://github.com/')
  return {
    home: { title: 'Home', url: '/' },
    articles: { url: urlOf('article') ?? ARTICLES.url },
    authors: { url: urlOf('author') ?? AUTHORS.url, icon: iconOf('author') },
    series: { url: urlOf('page-series') ?? SERIES.url },
    bookmarks: { url: BOOKMARKS_PAGE.url, icon: iconOf('bookmark') },
    feed: { url: config.feed?.url ?? CONFIG.feed.url, icon: iconOf('rss') },
    top: { title: 'Back to top', url: '#body', icon: iconOf('up') },
    'mit-license': { title: 'MIT License', url: 'https://opensource.org/license/mit' },
    ...(config.repository && {
      'source-code': isOnGitHub
        ? { title: 'Source code on GitHub', url: config.repository, icon: iconOf('github') }
        : { title: 'Source code', url: config.repository },
    }),
  }
}

/* A site's links, by name: its own, each with the default's properties that it
   doesn't set, then the other defaults, without those to pages it doesn't have */
export function linksOf(config: IConfig, urlOf: UrlOf, own: Record<string, ILinkEntry | null>, hasPage: (url: string) => boolean): Record<string, ILinkEntry> {
  const defaults = defaultLinks(config, urlOf)
  const links: Record<string, ILinkEntry> = {}
  for (const [name, link] of Object.entries(own)) if (link) links[name] = { ...defaults[name], ...link }
  for (const [name, link] of Object.entries(defaults)) {
    if (!Object.hasOwn(own, name) && (!link.url.startsWith('/') || hasPage(link.url))) links[name] = link
  }
  return links
}

/* Whether a name is that of a default, which can be left empty */
export const isDefaultLink = (name: string, config: IConfig) => Object.hasOwn(defaultLinks(config, () => undefined), name)
