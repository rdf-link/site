/* The files that a page is published as, one for each of its formats, HTML first: with
   the media type of each, and what it is called. The feed and robots.txt have a fixed address,
   that of their only file. */
import type { Page } from '@rdf-link/object/page'
import { FILE } from '@rdf-link/vocabulary'
import { pageFileUrl } from '../../content/mod.ts'
import type { Website } from '../../object/mod.ts'
import { localName } from '../../utils/words.ts'
import { isSame } from '../../utils/same.ts'

export default function pageFiles(site: Website, page: Page) {
  // Defaults
  const url = page.url ?? site.local(page.value)
  const isFixed = [site.feed, site.robots].some((fixed) => isSame(fixed, page))

  return [...page.formats].sort((a, b) => Number(b.value === FILE.Html) - Number(a.value === FILE.Html)).map(({ value, mediaType, extensions }) => ({
    url: isFixed ? url : pageFileUrl({ url }, [...extensions][0]!),
    mediaType,
    name: value === FILE.Html ? 'HTML' : localName(value),
  }))
}
