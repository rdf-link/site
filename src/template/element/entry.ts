/* What shows with the declaration of a type: a thing of the site's own data in a
   list, with the template of its type, if the site has one, or else its title and
   description, then the properties that its type declares, in order; and the
   content of a page of a declared type, in the same way, after its Markdown. A page can
   have a template of its own too. */
import type { File } from '@rdf-link/object/file'
import type { Page, PageDate } from '@rdf-link/object/page'
import type { IOwnType, Website } from '../../object/mod.ts'
import { kindOf } from '../../rdf/mod.ts'
import { formatDate, formatDay } from '../../utils/date.ts'
import { textIn } from '../../utils/language.ts'
import { renderMarkdown } from '../../utils/markdown.ts'
import { html, join, optional, raw } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import { capitalised, inWords } from '../../utils/words.ts'
import type { Datatype, IHtmlValue, IPropertyEntry, ITemplateTools, ITypeTemplate, ValueClass } from '../../type/mod.ts'
import collectionList from './list.ts'
import time from './time.ts'

/* By datatype, or class */
const VALUES: Record<Datatype | ValueClass, (site: Website, value: any) => IHtmlValue> = {
  Boolean: (_, value: boolean) => (value ? 'Yes' : 'No'),
  Date: (_, value: PageDate) => time(value, formatDate),
  File: (site, { value }: File) => link(site.local(value)),
  Integer: (_, value: number) => value,
  Markdown: (_, value: string) => raw(renderMarkdown(value)),
  Number: (_, value: number) => value,
  Page: (site, page: Page) => link(site.local(page.value), titleOf(page)),
  Text: (_, value: string) => value,
  Url: (site, value: string) => link(site.local(value)),
}

const link = (url: string, text?: string) => html`<a href="${url}">${text ?? url}</a>`

export default function entry(site: Website, page: Page, item: Page) {
  // Defaults
  const type = site.typeOfItem(item)
  if (type?.template) return html`<li>${withTemplate(type.template, site, page, item)}</li>`
  const { url } = item
  const title = textIn(item.title, page.languageTag)
  const description = textIn(item.description, page.languageTag)

  // Template
  return html`<li>${url ? html`<a href="${url}">${title}</a>` : title}${optional`<p>${description}</p>`}${type && properties(site, item, type)}</li>`
}

export function typedPage(site: Website, page: Page, type: IOwnType) {
  if (type.template) return html`${withTemplate(type.template, site, page)}`

  // Template
  return html`${site.contentOf(page)}${properties(site, page, type)}`
}

export const withTemplate = (template: ITypeTemplate, site: Website, page: Page, item: Page = page) => template(item, {
  site,
  page,
  content: site.contentOf(page),
  formatDate,
  formatDay,
  html,
  join,
  /* Checked here, as a template's lists are only known once it runs */
  list: (name, limit) => {
    if (!site.collection(name)) throw new Error(`A template lists ${name}, which is not a collection, or a series, of this site`)
    return collectionList(site, page, { name, limit })
  },
  optional,
  raw,
  renderMarkdown: (text) => renderMarkdown(text),
  text: (texts) => textIn(texts, page.languageTag),
  time,
} satisfies ITemplateTools)

/* The values of a property that a type declares */
export function valuesOf(item: Page, name: string, property: IPropertyEntry): unknown[] {
  const value = (item as unknown as Record<string, unknown>)[name]
  if (property.maxCount !== 1) return [...value as Set<unknown>]
  return value === undefined ? [] : [value]
}

/* Those that the type declares, and the thing or page has */
function properties(site: Website, item: Page, type: IOwnType) {
  // Defaults
  const shown = Object.entries(type.property ?? {}).flatMap(([name, property]) => {
    const values = valuesOf(item, name, property).map((value) => VALUES[kindOf(property)](site, value))
    return values.length === 0 ? [] : [html`<dt>${capitalised(property.label ?? inWords(name))}</dt>${values.map((value) => html`<dd>${value}</dd>`)}`]
  })

  // Template
  return shown.length > 0 && html`<dl>${shown}</dl>`
}
