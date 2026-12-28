/* The shapes that the RDF of a site has to conform to, in SHACL: those of @rdf-link/shapes, for
   what every site has, and one for each of the site's own types, which are published with
   its Turtle, and import the others. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NS, OWL, PAGE, RDF, RESOURCE, SCHEMA, XSD } from '@rdf-link/vocabulary'
import { DataFactory, Parser, Store, type Quad } from 'n3'
import type { OwnType } from '../type/own-type.ts'
import { readJsonLd } from './jsonld.ts'

const { quad } = DataFactory

const inOneGraph = (quads: Quad[]) => new Store(quads.map(({ subject, predicate, object }) => quad(subject, predicate, object)))

/* In a dataset of their own, whatever the graph they are published in */
export const PUBLISHED: Store = new Store(['file', 'page', 'resource', 'site']
  .flatMap((name) => [...inOneGraph(new Parser().parse(readFileSync(fileURLToPath(import.meta.resolve(`@rdf-link/shapes/${name}`)), 'utf8')))]))

const CONTEXT = {
  sh: NS.SHACL.iri,
  xsd: NS.XSD.iri,
  class: { '@id': 'sh:targetClass', '@type': '@id' },
  datatype: { '@id': 'sh:datatype', '@type': '@id' },
  imports: { '@id': OWL.imports, '@type': '@id' },
  maxCount: { '@id': 'sh:maxCount', '@type': 'xsd:integer' },
  minCount: { '@id': 'sh:minCount', '@type': 'xsd:integer' },
  name: 'sh:name',
  nodeKind: { '@id': 'sh:nodeKind', '@type': '@id' },
  or: { '@id': 'sh:or', '@container': '@list' },
  path: { '@id': 'sh:path', '@type': '@id' },
  property: 'sh:property',
  subClassOf: { '@id': 'http://www.w3.org/2000/01/rdf-schema#subClassOf', '@type': '@id' },
  uniqueLang: 'sh:uniqueLang',
}

/* What everything of the site's own data has. A page of a type is one of Page too, whose shape has them */
const ENTRY = [
  { path: RESOURCE.title, name: 'title', datatype: RDF.langString, uniqueLang: true, minCount: 1 },
  { path: RESOURCE.description, name: 'description', datatype: RDF.langString, uniqueLang: true },
  { path: SCHEMA.url, name: 'URL', datatype: XSD.anyURI, maxCount: 1 },
]

/* At the address that they are published at */
export async function shapesOf(types: OwnType[], address: string): Promise<Store> {
  const nodes = types.flatMap(({ class: target, isPage, name, properties }) => [
    {
      '@id': `${address}#${name}`,
      '@type': 'sh:NodeShape',
      class: target,
      property: [
        ...(isPage ? [] : ENTRY),
        ...properties.map(({ datatypes, label, max, min, path }) => ({
          path,
          name: label,
          /* A thing with an address can be on another site, so nothing here has to say its class */
          ...(datatypes.length === 0 ? { nodeKind: 'sh:IRI' } : datatypes.length > 1 ? { or: datatypes.map((datatype) => ({ datatype })) } : { datatype: datatypes[0] }),
          ...(min > 0 && { minCount: min }),
          ...(max < Infinity && { maxCount: max }),
        })),
      ],
    },
    ...(isPage ? [{ '@id': target, subClassOf: PAGE.Page }] : []),
  ])
  const ontology = { '@id': address, '@type': OWL.Ontology, imports: PUBLISHED.getObjects(null, OWL.versionIRI, null).map(({ value }) => value) }
  return inOneGraph(await readJsonLd({ '@context': CONTEXT, '@graph': [ontology, ...nodes] }))
}
