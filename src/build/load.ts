/* All that a site's files say, from its folder: read, checked, with its defaults, written as
   RDF, validated, and then as the objects that templates get. Each step only has what the one
   before gave, so the files are not looked at again. */
import { Store } from 'n3'
import { describeSite, ownShapes, PUBLISHED, validate } from '../rdf/mod.ts'
import { checkSite, readSite, resolveSite, type ISiteData, type Mode } from '../read/mod.ts'
import { Website } from '../site/mod.ts'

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
  return { site: new Website(written, data), written, graphs, shapes }
}
