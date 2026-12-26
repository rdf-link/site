/* Renders a site's pages, feed, sitemap, robots.txt and default icons, and
   writes nothing. */
import { CONFIG } from '../config/mod.ts'
import { favicon, feed, htmlDocument, ICONS, iconUrl, robots, sitemap, SITEMAP } from '../template/mod.ts'
import type { IPage, ISite } from '../type/mod.ts'

/* The name of the file that has a page */
export const htmlFile = ({ url }: IPage) => (url === '/' ? 'index.html' : `${url.slice(1)}.html`)

/* Every file that a template writes: its content, by its name */
export function render(site: ISite): Map<string, string> {
  const files = new Map([[SITEMAP.url.slice(1), String(sitemap(site))]])
  for (const [name, icon] of Object.entries(ICONS)) files.set(iconUrl(name).slice(1), String(icon))
  if (site.favicon === CONFIG.favicon) files.set(CONFIG.favicon.slice(1), String(favicon(site)))
  for (const page of site.pages) {
    const shown = { ...site, ...site.textsIn(page.language) }
    if (page === site.feed) files.set(page.url.slice(1), String(feed(shown, page)))
    else if (page === site.robots) files.set(page.url.slice(1), robots(site, site.robots))
    else files.set(htmlFile(page), String(htmlDocument(shown, page)))
  }
  return new Map([...files].map(([name, content]) => [name, `${content}\n`]))
}
