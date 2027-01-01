/* Members of a collection, all of one type, as the items of a list. */
import type { Page } from '@rdf-link/object/page'
import type { Referenceable } from '@rdf-link/object/resource'
import type { Type } from '../../../model/mod.ts'
import type { Markup } from '../../../utils/markup.ts'
import type { View } from '../../../view/mod.ts'
import entry from './entry.ts'
import { linkItem } from './link-list.ts'

export default function memberItems(members: Page[], type: Type | undefined, view: View): Markup[] {
  const isLinked = type?.is('Referenceable')
  return members.map((member) => (isLinked ? linkItem(member as Referenceable, view, { dated: true }) : entry(member, view)))
}
