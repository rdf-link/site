import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* Links to pages, on the site or another, in its data/link.yml. One to a page on
   the site can do without a title, as the page has its own */
export const Link = {
  class: PAGE.Link,
  property: {
    title: { path: PAGE.title, label: 'title', datatype: 'Text', maxCount: 1 },
    url: { path: PAGE.url, label: 'URL', datatype: 'Url', minCount: 1, maxCount: 1 },
    icon: { path: PAGE.icon, label: 'icon', datatype: 'File', maxCount: 1 },
    tag: { path: PAGE.tag, label: 'tag', datatype: 'Text' },
    dateReferenced: { path: PAGE.dateReferenced, label: 'date referenced', datatype: 'Date', maxCount: 1 },
  },
} as const satisfies IDefaultTypeEntry
