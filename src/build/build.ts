/* Builds a site: writes everything that it publishes, its pages and its files, then indexes it for
   search. */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Page } from '@rdf-link/object/page'
import { DEFAULTS, type Mode } from '../read/mod.ts'
import { fileUrl, PAGE_FORMATS } from '../utils/url.ts'
import { publishAssets } from './asset.ts'
import { loadSite } from './load.ts'
import { render } from './render.ts'
import { publishSearch } from './search.ts'

export interface IBuildOptions {
  /* Where the site is read from, and where its website is written */
  source: string
  output: string
  /* prod by default */
  mode?: Mode
}

/* From the source folder to the output folder. Files already there are kept,
   unless one of the site's has the same name, or it is that of a page left out,
   from an earlier build */
export async function build({ source, output, mode = 'prod' }: IBuildOptions): Promise<void> {
  const { unpublished, ...publication } = await loadSite(source, mode)
  const { site } = publication
  const files = render(publication)
  for (const [name, content] of files) {
    const file = path.join(output, name)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, content)
  }
  await publishAssets(publication, source, output)

  /* In a format that a page no longer has, or of a page left out, or one of this package's that the site
     does without */
  const things = [...site.publishables]
  const published = new Set([...files.keys()].map((name) => `/${name}`).concat(things.map(({ url }) => url!)))
  const pages = [...things.filter((thing) => thing instanceof Page), ...unpublished]
  const earlier = [
    ...Object.keys({ ...DEFAULTS.data.asset, ...DEFAULTS.data.page }),
    ...pages.flatMap(({ url }) => PAGE_FORMATS.map((extension) => fileUrl(url!, extension))),
  ]
  for (const url of earlier) if (!published.has(url)) await rm(path.join(output, url), { force: true })
  for (const { url, reason } of unpublished) console.log(`Left out ${url}: ${reason}`)

  await publishSearch(output)
  console.log(`Published ${things.length} pages and files to ${output}, for ${mode}`)
}
