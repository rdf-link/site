/* What shows with the declaration of a type: a thing of the site's own data in a
   list, with the template of its type, if the site has one, or else its title and
   description, then the properties that its type declares, in order. A page of a
   declared type has those after its Markdown: see page.ts. */
import { File } from '../../../object/file/mod.ts'
import type { Page } from '../../../object/page/mod.ts'
import type { ResourceDate } from '../../../object/resource/mod.ts'
import type { Datatype, Property } from '../../../model/mod.ts'
import { formatDate } from '../../../utils/date.ts'
import { html, optional, raw, type IHtmlValue, type Markup } from '../../../utils/markup.ts'
import { capitalised } from '../../../utils/words.ts'
import { anchor, link, time, type View } from '../../../view/mod.ts'

/* How the values of each datatype show. Any other is as it is */
const VALUES: Partial<Record<Datatype, (value: any, view: View) => IHtmlValue>> = {
  Boolean: (value: boolean) => (value ? 'Yes' : 'No'),
  Date: (value: ResourceDate) => time(value, formatDate),
  LangString: (value: { string: string }) => value.string,
  Markdown: (value: string, { renderMarkdown }) => raw(renderMarkdown(value)),
  Url: (value: string, { site }) => anchor(site.local(value), site.local(value)),
}

/* A page, or another thing that has a title, is a link with it, and anything else has its address */
function shownValue(value: unknown, { datatype }: Property, view: View): IHtmlValue {
  if (datatype) return VALUES[datatype]?.(value, view) ?? value as IHtmlValue
  const thing = value as Page
  const address = view.site.local(thing.value)
  return thing instanceof File || !view.types.of(thing) ? anchor(address, address) : view.link(thing)
}

export default function entry(item: Page, view: View): Markup {
  // Defaults
  const { text, types } = view
  const type = types.of(item)
  if (type?.template) return html`<li>${view.render(type.template, item)}</li>`

  // Template
  return html`<li>${link(item, view)}${optional`<p>${text(item.description ?? [])}</p>`}${properties(item, view)}</li>`
}

/* Those that the site's own type of the thing declares, and it has, but for its url, which its title leads to */
export function properties(item: Page, view: View) {
  // Defaults
  const { types } = view
  const shown = (types.of(item)?.own ?? []).filter(({ name }) => name !== 'url').flatMap((property) => {
    const values = property.of(item, types.toObject).map((value) => shownValue(value, property, view))
    return values.length === 0 ? [] : [html`<dt>${capitalised(property.label)}</dt>${values.map((value) => html`<dd>${value}</dd>`)}`]
  })

  // Template
  return shown.length > 0 && html`<dl>${shown}</dl>`
}
