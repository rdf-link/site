/* What shows with the declaration of a type: an entry of the site's own data in a
   list, with the template of its type, if the site has one, or else its title and
   description, then the properties that its type declares, in order; and the
   content of a page of a declared type, in the same way, after its Markdown. */
import { formatDate, formatDay } from '../../utils/date.ts'
import { renderMarkdown } from '../../utils/markdown.ts'
import { list } from '../../utils/list.ts'
import { html, join, optional, raw } from '../../utils/markup.ts'
import type { Datatype, EntryValue, IEntry, IHtmlValue, IPage, ISite, ITemplateTools, IType, OneOrMore, ValueClass } from '../../type/mod.ts'
import collectionList from './list.ts'
import time from './time.ts'

/* By datatype, or class */
const VALUES: Record<Datatype | ValueClass, (value: EntryValue, site: ISite) => IHtmlValue> = {
  Boolean: (value) => (value ? 'Yes' : 'No'),
  Date: (value) => time(String(value), formatDate),
  File: (value) => link(value),
  Integer: (value) => value,
  Markdown: (value) => raw(renderMarkdown(String(value))),
  Number: (value) => value,
  /* Nothing for a page that is left out of the site */
  Page: (value, site) => {
    const page = site.page(String(value))
    return page && link(value, page.title)
  },
  Text: (value) => value,
  Url: (value) => link(value),
}

const link = (url: EntryValue, text?: string | null) => html`<a href="${url}">${text ?? url}</a>`

export default function entry(site: ISite, page: IPage, item: IEntry, type?: IType) {
  if (type?.template) return html`<li>${type.template(item, tools(site, page))}</li>`

  // Defaults
  const { title, description, url } = item

  // Template
  return html`<li>${url ? html`<a href="${url}">${title}</a>` : title}${optional`<p>${description}</p>`}${properties(site, item, type)}</li>`
}

export function typedPage(site: ISite, page: IPage, type: IType) {
  if (type.template) return html`${type.template(page, tools(site, page))}`

  // Template
  return html`${page.content}${properties(site, page, type)}`
}

const tools = (site: ISite, page: IPage): ITemplateTools => ({
  site,
  page,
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
  time,
})

/* Those that the type declares, and the entry or page has. Checked to have values
   of their datatype or class */
function properties(site: ISite, item: IEntry | IPage, type?: IType) {
  // Defaults
  const written = item as Record<string, OneOrMore<EntryValue> | null | undefined>
  const shown = Object.entries(type?.property ?? {}).flatMap(([name, property]) => {
    const values = list(written[name]).filter((value) => value !== '').map((value) => VALUES[property.class ? property.class : property.datatype](value, site))
      .filter((value) => value !== undefined)
    return values.length === 0 ? [] : [html`<dt>${capitalised(property.label ?? inWords(name))}</dt>${values.map((value) => html`<dd>${value}</dd>`)}`]
  })

  // Template
  return shown.length > 0 && html`<dl>${shown}</dl>`
}

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/* startDate as start date */
const inWords = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, (_, end, start) => `${end} ${start.toLowerCase()}`)
