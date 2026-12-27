/* A list of links to pages, each with its date when it is given one. The
   current page is marked but not linked. Left out when there are none. */
import type { Page, PageDate } from '@rdf-link/object/page'
import { formatDay } from '../../utils/date.ts'
import { html, join } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import type { Website } from '../../site/mod.ts'
import type { View } from '../view.ts'
import link from './link.ts'
import time from './time.ts'

interface ILinkItem {
  title: string
  url: string
  date?: PageDate | undefined
  isCurrent?: boolean
}

/* What there is to say of a link to a page, or of a link of the site: its title, in its own
   language, and its address. The homepage has the title of the site, so it goes by another here */
export function linkTo(page: Page, site: Website): ILinkItem {
  const url = page.url ?? site.local(page.value)
  return { title: page.value === site.absolute('/') ? 'Home' : titleOf(page) ?? url, url }
}

/* The same, with the page's own title, and its date */
export const datedLink = (page: Page, site: Website): ILinkItem => {
  const { title, url } = linkTo(page, site)
  return { title: titleOf(page) ?? title, url, date: page.dateIssued }
}

/* A page, or a link, in the site's navigation, with its title in the language of the page
   that shows it, and the part of its icon that shows, which has the id root */
export function navigationLink(item: Page, { site, text }: View) {
  const { url } = linkTo(item, site)
  return { title: text(item.title) ?? url, url, icon: item.icon && `${site.local(item.icon.value)}#root` }
}

export default function linkList(links: ILinkItem[], { ordered = false } = {}) {
  if (links.length === 0) return null

  // Defaults
  const items = links.map(linkItem)

  // Template
  return ordered ? html`<ol>${items}</ol>` : html`<ul>${items}</ul>`
}

export function linkItem({ title, url, date, isCurrent }: ILinkItem) {
  // Defaults
  const name = isCurrent ? html`<span aria-current="page">${title}</span>` : link(title, url)
  const day = date && time(date, formatDay)

  // Template
  return html`<li>${join([name, day], ', ')}</li>`
}
