import { FILE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* A file at a fixed address, in one format, such as those of a site's asset folder.
   None is written: its format is that of its extension, in config/format.yml */
export const File = {
  class: FILE.File,
  property: {
    url: { path: FILE.url, label: 'URL', datatype: 'Url', minCount: 1, maxCount: 1 },
    format: { path: FILE.format, label: 'format', node: 'Format', maxCount: 1 },
  },
} as const satisfies IDefaultTypeEntry
