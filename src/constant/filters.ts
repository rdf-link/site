/* The filters that searchFilter, in config.md, can add to the search window,
   with what each is called in it. */
import type { SearchFilter } from '../type/mod.ts'

export const FILTERS: Record<SearchFilter, string> = {
  author: 'Author',
  dateIssued: 'Published',
  dateModified: 'Updated',
  priorVersion: 'Prior version',
  series: 'Series',
  status: 'Status',
  tag: 'Tag',
  type: 'Type',
  version: 'Version',
}
