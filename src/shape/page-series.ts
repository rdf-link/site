import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* Series of pages to read in order, in its data/page-series.yml */
export const PageSeries = {
  class: PAGE.PageSeries,
  property: {
    title: { path: PAGE.title, label: 'title', datatype: 'Text', minCount: 1, maxCount: 1 },
    description: { path: PAGE.description, label: 'description', datatype: 'Text', maxCount: 1 },
    page: { path: PAGE.page, label: 'page', class: 'Page' },
  },
} as const satisfies IDefaultTypeEntry
