import { SHACL, SITE } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'

/* What pages have when they don't set it, in pageDefaults in config.yml: the properties of any
   page, but for its type and address, and these. The targets are only for an override, and say
   which pages it is for, as those of a shape do in SHACL: those of a type, by its name, or
   single ones, by their addresses. */
export const PageDefaults = {
  class: SITE.PageDefaults,
  property: {
    override: { path: SITE.override, label: 'override', node: 'PageDefaults' },
    targetClass: { path: SHACL.targetClass, label: 'target class', datatype: 'Text' },
    targetNode: { path: SHACL.targetNode, label: 'target node', class: 'Page' },
  },
} as const satisfies IDefaultTypeEntry
