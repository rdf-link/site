/* What shows with the declaration of a type: a thing of the site's own data in a
   list, with the template of its type, if the site has one, or else its title and
   description, then the properties that its type declares, in order; and the
   content of a page of a declared type, in the same way, after its Markdown. */
import type { File } from '@rdf-link/object/file'
import type { Page, PageDate } from '@rdf-link/object/page'
import type { Kind, OwnType } from '../../shape/mod.ts'
import type { Website } from '../../site/mod.ts'
import { formatDate } from '../../utils/date.ts'
import { renderMarkdown } from '../../utils/markdown.ts'
import { html, optional, raw, type IHtmlValue, type Markup } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import { capitalised } from '../../utils/words.ts'
import type { View } from '../view.ts'
import link from './link.ts'
import time from './time.ts'

/* How the values of each kind show. Any other is as it is */
const VALUES: Partial<Record<Kind, (value: any, site: Website) => IHtmlValue>> = {
  Boolean: (value: boolean) => (value ? 'Yes' : 'No'),
  Date: (value: PageDate) => time(value, formatDate),
  File: ({ value }: File, site) => link(site.local(value), site.local(value)),
  Markdown: (value: string) => raw(renderMarkdown(value)),
  Page: (page: Page, site) => link(titleOf(page) ?? site.local(page.value), site.local(page.value)),
  Url: (value: string, site) => link(site.local(value), site.local(value)),
}

export default function entry(item: Page, view: View): Markup {
  // Defaults
  const { site, text } = view
  const type = site.typeOfItem(item)
  const template = templateOf(type, site)
  if (template) return html`<li>${view.own(template, item)}</li>`

  // Template
  return html`<li>${link(text(item.title), item.url)}${optional`<p>${text(item.description)}</p>`}${type && properties(item, type, site)}</li>`
}

/* The content of a page of a type */
export function typedPage(type: OwnType, view: View): Markup {
  const template = templateOf(type, view.site)
  return template ? view.own(template) : html`${view.content}${properties(view.page, type, view.site)}`
}

/* The file of a type's template has the name of that of its declaration: music-event for MusicEvent */
const templateOf = (type: OwnType | undefined, site: Website) => type && site.template(type.file)

/* Those that the type declares, and the thing or page has */
function properties(item: Page, type: OwnType, site: Website) {
  // Defaults
  const shown = Object.entries(type.own).flatMap(([name, property]) => {
    const values = property.of(item, name).map((value) => VALUES[property.kind]?.(value, site) ?? value as IHtmlValue)
    return values.length === 0 ? [] : [html`<dt>${capitalised(property.label)}</dt>${values.map((value) => html`<dd>${value}</dd>`)}`]
  })

  // Template
  return shown.length > 0 && html`<dl>${shown}</dl>`
}
