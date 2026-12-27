/* A member of a collection, or of a series, in a list. */
import type { Author, Collection, Link, Page, PageSeries } from '@rdf-link/object/page'
import { ENTRIES } from '../../shape/mod.ts'
import { html, optional, type Markup } from '../../utils/markup.ts'
import { isSame } from '../../utils/same.ts'
import type { View } from '../view.ts'
import entry from './entry.ts'
import { datedLink, linkItem, linkTo } from './link-list.ts'
import { linkOf } from './link.ts'

type MemberTemplate = (member: any, view: View) => Markup

/* By type, for those that aren't pages */
const TEMPLATES: Record<string, MemberTemplate> = {
  Author: (author: Author, view) => html`<li>${linkOf(author, view)}</li>`,
  Link: (item: Link, { site }) => linkItem({ ...linkTo(item, site), date: item.dateReferenced }),
  PageSeries: (series: PageSeries, view) => html`<li>${linkOf(series, view)}${optional`<p>${view.text(series.description)}</p>`}</li>`,
}

const pageItem: MemberTemplate = (member: Page, { page, site }) => linkItem({ ...datedLink(member, site), isCurrent: isSame(member, page) })

/* Every member of a collection, in order */
export default function members(collection: Collection, view: View): Markup[] {
  const kind = view.site.kindOf(collection)
  const template = kind === ENTRIES ? entry : TEMPLATES[kind.type ?? ''] ?? pageItem
  return view.site.members(collection).map((member) => template(member, view))
}
