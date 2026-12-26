/* A list of links to pages, each with its date when it is given one. The
   current page is marked but not linked. Left out when there are none. */
import { formatDay } from '../../utils/date.ts'
import { html, join } from '../../utils/markup.ts'
import type { IPage } from '../../type/mod.ts'
import time from './time.ts'

interface IItem {
  title?: string | null | undefined
  url: string
  date?: string | null | undefined
  isCurrent?: boolean
}

/* A page, as a link with its date */
export const datedLink = ({ title, url, dateIssued }: IPage) => ({ title, url, date: dateIssued })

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
