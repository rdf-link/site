import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* A set of things that pages can show. Those of data/collection.yml have a title, a
   description and a memberType, checked in content/check.ts. A series is not one of these: see
   PageSeries */
export const Collection = {
  class: PAGE.Collection,
  property: {
    title: { path: PAGE.title, label: 'title', datatype: 'Text', minCount: 1, maxCount: 1 },
    description: { path: PAGE.description, label: 'description', datatype: 'Text', maxCount: 1 },
    /* The name of a type, or the full address of a class */
    memberType: { path: PAGE.memberType, label: 'member type', datatype: 'Text', minCount: 1, maxCount: 1 },
    /* Worked out from memberType, so it can't be written. Without a class, as it can be anything */
    member: { path: PAGE.member, label: 'member' },
  },
} as const satisfies IDefaultTypeEntry
