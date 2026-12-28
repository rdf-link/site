/* The members of a collection, or of a series, in order, as the items of a list. */
import type { Collection } from '@rdf-link/object/page'
import type { Referenceable } from '@rdf-link/object/resource'
import type { Markup } from '../../../utils/markup.ts'
import type { View } from '../../../view/mod.ts'
import entry from './entry.ts'
import { linkItem } from './link-list.ts'

export default function members(collection: Collection, view: View): Markup[] {
  const isLinked = view.types.memberTypeOf(collection)?.is('Referenceable')
  return view.types.members(collection).map((member) => (isLinked ? linkItem(member as Referenceable, view, { dated: true }) : entry(member, view)))
}
