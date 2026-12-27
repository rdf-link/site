/* The addresses of the files that this package publishes with every site's own */
import { CONFIG } from '../../config/mod.ts'

export const SITEMAP = '/sitemap.xml'

/* Only with Turtle, which they are for: see rdf/shapes.ts */
export const SHAPES = '/shapes.ttl'

export const SCRIPTS = [
  '/js/site-nav.js',
  '/js/page-bookmark.js',
  '/js/page-list.js',
  '/js/page-table-of-contents.js',
  '/pagefind/pagefind-component-ui.js',
]

/* The icons of the default links, by name. Each is published at its address,
   unless the site's assets have a file there */
export const ICON_NAMES = ['author', 'bookmark', 'github', 'rss', 'up'] as const

export const iconUrl = (name: string) => `/icon/${name}.svg`

/* As the icon of a link, which is the part of the file with the id root */
export const iconOf = (name: typeof ICON_NAMES[number]) => `${iconUrl(name)}#root`

/* Those that a site has besides its assets */
export const packageFiles = (favicon: string | null | undefined): string[] => [
  ...ICON_NAMES.map(iconUrl), ...SCRIPTS, CONFIG.stylesheet as string, SITEMAP,
  /* Only published for a site without its own */
  ...(favicon === CONFIG.favicon ? [CONFIG.favicon] : []),
]
