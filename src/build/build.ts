/* Builds a site: renders its pages, feed, sitemap and robots.txt, publishes its scripts,
   stylesheets and assets, then indexes it for search. */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { SHAPES_FILE, type Mode } from '../read/mod.ts'
import { PAGE_FORMATS } from '../shape/mod.ts'
import { publishAssets } from './assets.ts'
import { loadSite } from './load.ts'
import { fileOf, render } from './render.ts'
import { publishScripts } from './scripts.ts'
import { publishSearch } from './search.ts'
import { publishStyles } from './styles.ts'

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
  const site = await loadSite(source, mode)
  const files = render(site)
  for (const [name, content] of files) {
    const file = path.join(output, name)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, content)
  }
  /* In a format that a page no longer has */
  for (const page of site.written.pages) {
    for (const name of PAGE_FORMATS.map((extension) => fileOf(page, extension))) if (!files.has(name)) await rm(path.join(output, name), { force: true })
  }
  if (!files.has(SHAPES_FILE.slice(1))) await rm(path.join(output, SHAPES_FILE), { force: true })
  for (const page of site.written.unpublished) {
    const written = PAGE_FORMATS.map((extension) => fileOf(page, extension))
    /* The feed and robots.txt are at their address itself */
    const names = path.extname(page.url) ? [...written, page.url.slice(1)] : written
    for (const name of names) await rm(path.join(output, name), { force: true })
    console.log(`Left out ${page.url}: ${page.published === false ? 'published is false' : `its dateIssued, ${page.dateIssued}, is in the future`}`)
  }
  await publishAssets(source, output)
  await publishStyles(output)
  const scripts = await publishScripts(output)
  await publishSearch(output)
  console.log(`Rendered ${files.size} files and published ${scripts} scripts to ${output}, for ${mode}`)
}
