import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* The robots.txt file, in robots in config.yml: a page for crawlers, each by the name
   it goes by, or * for all those without rules of their own */
export const RobotsPage = {
  class: PAGE.RobotsPage,
  subClassOf: 'Page',
  property: {
    allowedUserAgent: { path: PAGE.allowedUserAgent, label: 'allowed user agent', datatype: 'Text' },
    disallowedUserAgent: { path: PAGE.disallowedUserAgent, label: 'disallowed user agent', datatype: 'Text' },
  },
} as const satisfies IDefaultTypeEntry
