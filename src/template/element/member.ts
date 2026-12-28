/* A member of a collection, or of a series, in a list. */
import type { Author, Collection, PageSeries } from '@rdf-link/object/page'
import type { Referenceable } from '@rdf-link/object/resource'
import { PAGE } from '@rdf-link/vocabulary'
import { ENTRIES } from '../../site/mod.ts'
import { html, optional, type Markup } from '../../utils/markup.ts'
import type { View } from '../view.ts'
import entry from './entry.ts'
import { linkItem } from './link-list.ts'
import link from './link.ts'

type MemberTemplate = (member: any, view: View) => Markup

/* By type, for those that aren't pages, or references */
const TEMPLATES: Record<string, MemberTemplate> = {
  [PAGE.Author]: (author: Author, view) => html`<li>${link(author, view)}</li>`,
  [PAGE.PageSeries]: (series: PageSeries, view) => html`<li>${link(series, view)}${optional`<p>${view.text(series.description)}</p>`}</li>`,
}

const linkedItem: MemberTemplate = (member: Referenceable, view) => linkItem(member, view, { dated: true })

/* Every member of a collection, in order */
export default function members(collection: Collection, view: View): Markup[] {
  const kind = view.types.kindOf(collection)
  const template = kind === ENTRIES ? entry : TEMPLATES[kind.type ?? ''] ?? linkedItem
  return view.types.members(collection).map((member) => template(member, view))
}
