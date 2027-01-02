/* Members of a collection, all of one type, as the items of a list. */
import type { Page } from '../../../object/page/mod.ts'
import type { Referenceable } from '../../../object/resource/mod.ts'
import type { Type } from '../../../model/mod.ts'
import type { Markup } from '../../../utils/markup.ts'
import type { View } from '../../../view/mod.ts'
import entry from './entry.ts'
import { linkItem } from './link-list.ts'

export default function memberItems(members: Page[], type: Type | undefined, view: View): Markup[] {
  const isLinked = type?.is('Page') || type?.is('Reference')
  return members.map((member) => (isLinked ? linkItem(member as Referenceable, view, { dated: true }) : entry(member, view)))
}
