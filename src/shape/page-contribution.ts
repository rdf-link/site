import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* What someone other than its author did for a page, written in the page's
   front matter */
export const PageContribution = {
  class: PAGE.PageContribution,
  property: {
    author: { path: PAGE.author, label: 'author', class: 'Author', minCount: 1, maxCount: 1 },
    description: { path: PAGE.description, label: 'description', datatype: 'Text', minCount: 1, maxCount: 1 },
  },
} as const satisfies IDefaultTypeEntry
