import { RDFS, SHACL } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'
import { FULL_ADDRESS } from './pattern.ts'

/* What a file that declares a type can have, such as those of this folder, or of a site's
   type folder. The values that subClassOf takes are in content/check.ts */
export const NodeShape = {
  class: SHACL.NodeShape,
  property: {
    class: { path: SHACL.targetClass, label: 'target class', datatype: 'Url', ...FULL_ADDRESS, minCount: 1, maxCount: 1 },
    /* Of the class, rather than of the shape */
    subClassOf: { path: RDFS.subClassOf, label: 'subclass of', datatype: 'Text', maxCount: 1 },
    /* By name */
    property: { path: SHACL.property, label: 'property', node: 'PropertyShape' },
  },
} as const satisfies IDefaultTypeEntry
