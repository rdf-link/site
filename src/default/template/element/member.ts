/* The members of a collection, or of a series, in order, as the items of a list. */
import type { Collection } from '../../../object/page/mod.ts'
import type { Markup } from '../../../utils/markup.ts'
import type { View } from '../../../view/mod.ts'
import memberItems from './member-items.ts'

export default function members(collection: Collection, view: View): Markup[] {
  return memberItems(view.types.members(collection), view.types.memberTypeOf(collection), view)
}
