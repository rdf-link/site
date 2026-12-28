/* The files of a site, as entries that become RDF: see rdf/graph.ts. */
export { resolve, type INamespace } from './address.ts'
export { CONTEXT, DEFAULTS, MODEL, PACKAGE } from './default.ts'
export { derive } from './derive.ts'
export { checkUnique, entriesFrom, type IEntries, type IEntry, type ILeftOut, type Mode } from './entries.ts'
export { readFolder, type IFolder, type Values } from './folder.ts'
export { withoutTargets } from './page-defaults.ts'
