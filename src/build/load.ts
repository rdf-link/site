/* All that a site's files say, from its folder: read, checked, with its defaults, written as
   RDF, validated, and then as the objects that templates get. Each step only has what the one
   before gave, so the files are not looked at again. */
import { checkSite, readSite, resolveSite } from '../content/mod.ts'
import { Website } from '../object/mod.ts'
import { describeSite, ownShapes, PUBLISHED, validate } from '../rdf/mod.ts'
import { listElement } from '../template/mod.ts'
import { renderMarkdown } from '../utils/markdown.ts'
import { raw } from '../utils/markup.ts'
import { Store } from 'n3'
import type { ISiteData, Mode } from '../type/mod.ts'

export interface ILoadedSite {
  /* What templates get */
  site: Website
  /* What the files say, for what isn't in the RDF, such as the Markdown itself */
  written: ISiteData
  /* What the Turtle of each page says, by its url */
  graphs: Map<string, Store>
  /* Those of the site's own types */
  shapes: Store
}

export async function loadSite(source: string, mode: Mode = 'prod'): Promise<ILoadedSite> {
  const files = await readSite(source)
  checkSite(files)
  const written = resolveSite(files, mode)
  const { data, graphs } = describeSite(written)
  const shapes = ownShapes(written)
  await validate(data, new Store([...PUBLISHED, ...shapes]))

  const site = new Website(written, { data })
  /* As it can show collections, which the pages of the site are in */
  for (const { url, body } of written.pages) {
    const page = site.page(url)
    if (page && body !== undefined) site.setContent(page, raw(renderMarkdown(body, (reference) => String(listElement(site, page, reference) ?? ''))))
  }
  for (const [name, { authorBio }] of Object.entries(written.authors)) if (authorBio) site.setContent(site.author(name), raw(renderMarkdown(authorBio)))
  return { site, written, graphs, shapes }
}
