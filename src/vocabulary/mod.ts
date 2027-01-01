/* The terms of the ontologies of this package, which are in its ontology folder, as constants. Those of
   others, such as RDF and SHACL, are in @rdf-link/vocabulary. */
export { FILE } from './file.ts'
export { PAGE } from './page.ts'
export { RESOURCE } from './resource.ts'
export { SITE } from './site.ts'

/* What the address of each term starts with, by the prefix that Turtle has for it */
export const NAMESPACES = {
  file: 'https://ns.rdf.link/file/',
  page: 'https://ns.rdf.link/page/',
  resource: 'https://ns.rdf.link/resource/',
  site: 'https://ns.rdf.link/site/',
} as const
