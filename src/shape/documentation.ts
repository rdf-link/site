import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* Pages that explain how something works or how to use it */
export const Documentation = {
  class: PAGE.Documentation,
  subClassOf: 'Page',
} as const satisfies IDefaultTypeEntry
