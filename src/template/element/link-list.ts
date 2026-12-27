/* A list of links to pages, each with its date when it is given one. The
   current page is marked but not linked. Left out when there are none. */
import type { Page, PageDate } from '@rdf-link/object/page'
import type { TermWrapper } from '@rdfjs/wrapper'
import type { Website } from '../../object/mod.ts'
import { formatDay } from '../../utils/date.ts'
import { html, join } from '../../utils/markup.ts'
import { textIn } from '../../utils/language.ts'
import { titleOf } from '../../utils/order.ts'
import time from './time.ts'

interface IItem {
  title?: string | null | undefined
  url: string
  date?: PageDate | undefined
  isCurrent?: boolean
}

/* A page, or a link, by its title, in its own language, and its address. The homepage has the
   title of the site, so it goes by another here */
export function linkTo(site: Website, thing: TermWrapper & { title: Map<string, string>, url?: string | undefined, languageTag?: string | undefined }) {
  const url = thing.url ?? site.local(thing.value)
  return { title: thing.value === site.absolute('/') ? 'Home' : titleOf(thing) ?? url, url }
}

/* A page, or a link, in the site's navigation, with its title in the language of the page
   that shows it, and the part of its icon that shows, which has the id root */
export function navigationLink(site: Website, page: Page, item: Page) {
  const { url } = linkTo(site, item)
  return { title: textIn(item.title, page.languageTag) ?? url, url, icon: item.icon && `${site.local(item.icon.value)}#root` }
}

/* A page, as a link with its date */
export const datedLink = (site: Website) => (page: Page) => ({ ...linkTo(site, page), title: titleOf(page), date: page.dateIssued })

export default function linkList(links: IItem[], { ordered = false } = {}) {
  if (links.length === 0) return null

  // Defaults
  const items = links.map(linkItem)

  // Template
  return ordered ? html`<ol>${items}</ol>` : html`<ul>${items}</ul>`
}

export function linkItem({ title, url, date, isCurrent }: IItem) {
  // Defaults
  const name = title ?? url
  const link = isCurrent ? html`<span aria-current="page">${name}</span>` : html`<a href="${url}">${name}</a>`
  const day = date && time(date, formatDay)

  // Template
  return html`<li>${join([link, day], ', ')}</li>`
}
