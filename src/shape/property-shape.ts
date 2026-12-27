import { SHACL } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'
import { FULL_ADDRESS } from './pattern.ts'

/* What the declaration of a property can have, in a type. A site's own types can only have
   path, datatype, class, minCount, maxCount and label. The values that datatype, class and
   node take are names, listed in content/check.ts and type/i_type.ts */
export const PropertyShape = {
  class: SHACL.PropertyShape,
  property: {
    path: { path: SHACL.path, label: 'path', datatype: 'Url', ...FULL_ADDRESS, maxCount: 1 },
    /* In the path of the shape, in SHACL */
    inversePath: { path: SHACL.inversePath, label: 'inverse path', datatype: 'Url', ...FULL_ADDRESS, maxCount: 1 },
    label: { path: SHACL.name, label: 'name', datatype: 'Text', maxCount: 1 },
    datatype: { path: SHACL.datatype, label: 'datatype', datatype: 'Text', maxCount: 1 },
    class: { path: SHACL.class, label: 'class', datatype: 'Text', maxCount: 1 },
    node: { path: SHACL.node, label: 'node', datatype: 'Text', maxCount: 1 },
    /* By name */
    property: { path: SHACL.property, label: 'property', node: 'PropertyShape' },
    minCount: { path: SHACL.minCount, label: 'min count', datatype: 'Integer', minInclusive: 0, message: 'a whole number, from 0', maxCount: 1 },
    maxCount: { path: SHACL.maxCount, label: 'max count', datatype: 'Integer', minInclusive: 1, message: 'a whole number, from 1', maxCount: 1 },
    uniqueLang: { path: SHACL.uniqueLang, label: 'unique languages', datatype: 'Boolean', maxCount: 1 },
    in: { path: SHACL.in, label: 'in', datatype: 'Text' },
    pattern: { path: SHACL.pattern, label: 'pattern', datatype: 'Text', maxCount: 1 },
    minInclusive: { path: SHACL.minInclusive, label: 'minimum inclusive', datatype: 'Number', maxCount: 1 },
    maxInclusive: { path: SHACL.maxInclusive, label: 'maximum inclusive', datatype: 'Number', maxCount: 1 },
    /* Completes "must be" */
    message: { path: SHACL.message, label: 'message', datatype: 'Text', maxCount: 1 },
  },
} as const satisfies IDefaultTypeEntry
