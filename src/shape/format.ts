import { FILE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* The format of a file, in config/format.yml */
export const Format = {
  class: FILE.Format,
  property: {
    mediaType: { path: FILE.mediaType, label: 'media type', datatype: 'Text', minCount: 1, maxCount: 1 },
    extension: { path: FILE.extension, label: 'extension', datatype: 'Text', minCount: 1 },
  },
} as const satisfies IDefaultTypeEntry
