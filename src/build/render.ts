/* Renders a site's pages, feed, sitemap, robots.txt, shapes and default icons, and
   writes nothing. */
import type { FeedPage } from '@rdf-link/object/page'
import { CONFIG } from '../config/mod.ts'
import { hasFormat, iconUrl, pageFileUrl, SHAPES, SITEMAP } from '../content/mod.ts'
import { writeTurtle } from '../rdf/mod.ts'
import { favicon, feed, htmlDocument, ICONS, markdown, robots, sitemap } from '../template/mod.ts'
import type { IPageData } from '../type/mod.ts'
import type { ILoadedSite } from './load.ts'

/* The name of the file that has a page, in the format with the extension given */
export const fileOf = (page: IPageData, extension: string) => pageFileUrl(page, extension).slice(1)

/* Every file that a template writes: its content, by its name */
export function render({ site, written, graphs, shapes }: ILoadedSite): Map<string, string> {
  const files = new Map<string, unknown>([[SITEMAP.slice(1), sitemap(site)]])
  for (const [name, icon] of Object.entries(ICONS)) files.set(iconUrl(name).slice(1), icon)
  if (written.config.favicon === CONFIG.favicon) files.set(CONFIG.favicon.slice(1), favicon(site))
  if (written.pages.some((page) => hasFormat(page, 'ttl'))) files.set(SHAPES.slice(1), writeTurtle(shapes))
  for (const page of written.pages) {
    if (page.type === 'FeedPage') files.set(page.url.slice(1), feed(site, site.page<FeedPage>(page.url)!))
    else if (page.type === 'RobotsPage') files.set(page.url.slice(1), robots(site, site.robots!))
    else {
      files.set(fileOf(page, 'html'), htmlDocument(site, site.page(page.url)!))
      if (hasFormat(page, 'md')) files.set(fileOf(page, 'md'), markdown(written, page))
      if (hasFormat(page, 'ttl')) files.set(fileOf(page, 'ttl'), writeTurtle(graphs.get(page.url)!))
    }
  }
  return new Map([...files].map(([name, content]) => [name, `${content}\n`]))
}
