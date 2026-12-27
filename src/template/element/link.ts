/* A link, or its text alone without an address, as what it is to may have no page. */
import { Author, Collection, type Page } from '@rdf-link/object/page'
import { attributes, html, type IHtmlValue } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import type { View } from '../view.ts'

export default function link(text: IHtmlValue, url: string | undefined, others: Record<string, string> = {}): IHtmlValue {
  return url ? html`<a${attributes({ href: url, ...others })}>${text}</a>` : text
}

/* The name of an author, linked to their place on the page that lists authors */
export const authorLink = (author: Author, { site }: View) => link(author.name, site.placeOf(author), { rel: 'author' })

/* A page, or a link, with its title, or an author, a collection or a series, linked to the page
   that shows them */
export function linkOf(thing: Author | Collection | Page, { site }: View): IHtmlValue {
  if (thing instanceof Author) return link(thing.name, site.placeOf(thing))
  if (thing instanceof Collection) return link(titleOf(thing), site.placeOf(thing))
  const url = thing.url ?? site.local(thing.value)
  return link(titleOf(thing) ?? url, url)
}
