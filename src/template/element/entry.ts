/* What shows with the declaration of a type: a thing of the site's own data in a
   list, with the template of its type, if the site has one, or else its title and
   description, then the properties that its type declares, in order. A page of a
   declared type has those after its Markdown: see page.ts. */
import type { File } from '@rdf-link/object/file'
import type { Page } from '@rdf-link/object/page'
import type { ResourceDate } from '@rdf-link/object/resource'
import type { Kind, OwnType } from '../../type/own-type.ts'
import { formatDate } from '../../utils/date.ts'
import { html, optional, raw, type IHtmlValue, type Markup } from '../../utils/markup.ts'
import { capitalised } from '../../utils/words.ts'
import type { View } from '../view.ts'
import link, { anchor } from './link.ts'
import time from './time.ts'

/* How the values of each kind show. Any other is as it is */
const VALUES: Partial<Record<Kind, (value: any, view: View) => IHtmlValue>> = {
  Boolean: (value: boolean) => (value ? 'Yes' : 'No'),
  Date: (value: ResourceDate) => time(value, formatDate),
  File: ({ value }: File, { site }) => anchor(site.local(value), site.local(value)),
  Markdown: (value: string, { renderMarkdown }) => raw(renderMarkdown(value)),
  Page: (page: Page, view) => link(page, view),
  Url: (value: string, { site }) => anchor(site.local(value), site.local(value)),
}

export default function entry(item: Page, view: View): Markup {
  // Defaults
  const { text, types } = view
  const type = types.of(item)
  /* The file of a type's template has the name of that of its declaration: music-event for MusicEvent */
  if (type && Object.hasOwn(view.publication.templates, type.file)) return html`<li>${view.render(type.file, item)}</li>`

  // Template
  return html`<li>${link(item, view)}${optional`<p>${text(item.description)}</p>`}${type && properties(item, type, view)}</li>`
}

/* Those that the type declares, and the thing or page has */
export function properties(item: Page, type: OwnType, view: View) {
  // Defaults
  const shown = type.properties.flatMap((property) => {
    const values = property.of(item).map((value) => VALUES[property.kind]?.(value, view) ?? value as IHtmlValue)
    return values.length === 0 ? [] : [html`<dt>${capitalised(property.label)}</dt>${values.map((value) => html`<dd>${value}</dd>`)}`]
  })

  // Template
  return shown.length > 0 && html`<dl>${shown}</dl>`
}
