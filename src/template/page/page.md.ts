/* The Markdown file of a page, with every property that the page has in its front matter:
   those written there, as they are, comments included, then those it has from elsewhere.
   These are its type, its address, its pageDefaults in config.yml, and its series in
   data/page-series.yml, by name. One left empty stays so, as that turns its default
   off. */
import { parseDocument } from 'yaml'
import type { IPageData, ISiteData } from '../../read/mod.ts'
import { list } from '../../utils/list.ts'

export default function markdown(page: IPageData, site: ISiteData): string {
  const { body: _body, source = '', ...properties } = page
  const series = Object.entries(site.series).filter(([, { page: urls }]) => list(urls).includes(page.url)).map(([name]) => name)
  /* Checked to have front matter */
  const [whole, frontMatter = ''] = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source) ?? ['']
  const written = parseDocument(frontMatter)
  const values = { ...properties, ...(series.length > 0 && { series }) }
  for (const [name, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && !written.has(name)) written.set(name, value)
  }
  /* Long texts stay on one line */
  return `---\n${written.toString({ lineWidth: 0 }).trimEnd()}\n---\n${source.slice(whole.length)}`.trimEnd()
}
