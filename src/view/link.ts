/* A link to something of the site, or elsewhere: every one in a page is written here, from the
   object of what it is to, for it to have the same title, address and icon wherever it is. */
import { Author, Collection } from '@rdf-link/object/page'
import type { Referenceable } from '@rdf-link/object/resource'
import { addressOf, placeOf } from '../site/mod.ts'
import { Entry } from '../model/mod.ts'
import { attributes, html, type IHtmlValue } from '../utils/markup.ts'
import type { View } from './view.ts'

/* A page, or a reference to one, an author, a collection, a series, or something of the site's own data */
export type Linked = Author | Collection | Referenceable

interface ILinkParts {
  title: string
  /* Undefined for what has no page */
  url: string | undefined
  icon?: string | undefined
}

export interface ILinkOptions {
  /* In place of the title */
  text?: IHtmlValue
  /* Its icon in place of the text, if it has one: the text is then its label */
  asIcon?: boolean
  /* Others of the element, such as rel */
  attributes?: Record<string, string | false | undefined>
}

/* What there is to show of a link: its title, in the language of the page that shows it, or the
   closest, or else its address, and the part of its icon that shows, which has the id root */
export function linkTo(thing: Linked, { site, text }: Pick<View, 'site' | 'text'>): ILinkParts {
  if (thing instanceof Author) return { title: thing.name, url: placeOf(thing, site) }
  if (thing instanceof Collection) return { title: text(thing.title) ?? '', url: placeOf(thing, site) }
  if (thing instanceof Entry) return { title: text(thing.title) ?? thing.url ?? '', url: thing.url }
  const url = addressOf(thing, site)
  return { title: text(thing.title) ?? url, url, icon: thing.icon && `${site.local(thing.icon.value)}#root` }
}

export default function link(thing: Linked, view: Pick<View, 'site' | 'text'>, { text, asIcon = false, attributes: others }: ILinkOptions = {}): IHtmlValue {
  // Defaults
  const { title, url, icon } = linkTo(thing, view)
  const label = asIcon && { title, 'aria-label': title }

  // Template
  return anchor(asIcon && icon ? html`<svg class="icon" aria-hidden="true"><use href="${icon}"></use></svg>` : text ?? title, url, { ...label, ...others })
}

/* The element itself, for an address that nothing on the site describes, such as that of the file of
   a page. Without an address, it is the text alone */
export const anchor = (text: IHtmlValue, url: string | undefined, others: ILinkOptions['attributes'] = {}): IHtmlValue =>
  (url ? html`<a${attributes({ href: url, ...others })}>${text}</a>` : text)
