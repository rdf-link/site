/* The Markdown of a page: its file, with every property that the page has in its front matter.
   Those written there stay as they are, comments included, then come those it has from
   elsewhere: its type, its address, its pageDefaults in site.yml, its series in
   data/page-series.yml, by name, and the versions before it. One left empty stays so, as that turns its default
   off. The links that name a reference, or a page, end with their addresses, for any other reader of
   Markdown to know them. */
import type { Page } from '../../object/page/mod.ts'
import { parseDocument } from 'yaml'
import { addressOf, linkedBy, priorVersionsOf } from '../../site/mod.ts'
import { splitFrontMatter } from '../../utils/front-matter.ts'
import { referencesIn } from '../../utils/markdown.ts'
import { byTitle } from '../../utils/order.ts'
import type { View } from '../../view/mod.ts'

export default function md(page: Page, { publication, site }: View): string {
  // Defaults
  /* Only a page with a file has this format */
  const { text, values: { type, url, ...values } } = publication.files.get(page.value)!
  const { frontMatter = '', body } = splitFrontMatter(text)
  const series = [...page.series].sort(byTitle).map(({ identifier }) => identifier)
  const versions = priorVersionsOf(page).map((version) => ({ ...(version.versionNumber && { versionNumber: version.versionNumber }), url: addressOf(version, site) }))
  const written = parseDocument(frontMatter)
  for (const [name, value] of Object.entries({ type, url, ...values, series: series.length > 0 ? series : null, priorVersion: values.priorVersion ?? (versions.length > 0 ? versions : null) })) {
    if (value !== null && !written.has(name)) written.set(name, value)
  }
  /* Not of what is left out */
  const definitions = referencesIn(body).flatMap((name) => {
    const to = linkedBy(name, site)
    const address = to && addressOf(to, site)
    return address ? [`[${name}]: ${address.startsWith('/') ? site.absolute(address) : address}`] : []
  }).join('\n')

  // Template
  /* Long texts stay on one line */
  return [`---\n${written.toString({ lineWidth: 0 }).trimEnd()}\n---\n${body}`.trimEnd(), definitions].filter(Boolean).join('\n\n')
}
