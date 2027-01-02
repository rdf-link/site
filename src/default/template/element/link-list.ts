/* A list of links, each with its date when the list is dated. That of the current
   page is marked but not linked. Left out when there are none. */
import { Page } from '../../../object/page/mod.ts'
import { Reference, type Referenceable } from '../../../object/resource/mod.ts'
import { formatDay } from '../../../utils/date.ts'
import { html, join } from '../../../utils/markup.ts'
import { isSame } from '../../../utils/thing.ts'
import { link, linkTo, time, type View } from '../../../view/mod.ts'

export default function linkList(items: Referenceable[], view: View, { dated = false, ordered = false } = {}) {
  if (items.length === 0) return null

  // Defaults
  const links = items.map((item) => linkItem(item, view, { dated }))

  // Template
  return ordered ? html`<ol>${links}</ol>` : html`<ul>${links}</ul>`
}

/* The date of a page is when it was published, and that of a reference when it was added */
export function linkItem(item: Referenceable, view: View, { dated = false } = {}) {
  // Defaults
  const isCurrent = item instanceof Page && isSame(item, view.page)
  const name = isCurrent ? html`<span aria-current="page">${linkTo(item, view).title}</span>` : link(item, view)
  const date = item instanceof Reference ? item.dateCreated : item instanceof Page ? item.dateIssued : undefined
  const day = dated && date && time(date, formatDay)

  // Template
  return html`<li>${join([name, day], ', ')}</li>`
}
