import { PAGE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* The authors of a site's pages, in its data/author.yml */
export const Author = {
  class: PAGE.Author,
  property: {
    authorName: { path: PAGE.authorName, label: 'author name', datatype: 'Text', minCount: 1, maxCount: 1 },
    authorPicture: { path: PAGE.authorPicture, label: 'author picture', datatype: 'File', maxCount: 1 },
    authorBio: { path: PAGE.authorBio, label: 'author bio', datatype: 'Markdown', maxCount: 1 },
    authorLink: { path: PAGE.authorLink, label: 'author link', class: 'Link' },
    authorOf: { inversePath: PAGE.author, label: 'author of' },
  },
} as const satisfies IDefaultTypeEntry
