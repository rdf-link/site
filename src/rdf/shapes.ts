/* The shapes that the RDF of a site has to conform to, in SHACL: those of the shapes folder of this
   package, for what every site has, and one for each of the site's own types, which are published
   with its Turtle, and import the others. */
import { readFileSync } from 'node:fs'
import { NS, OWL } from '@rdf-link/vocabulary'
import { DataFactory, Parser, Store, type Quad } from 'n3'
import type { Types } from '../model/mod.ts'
import { readJsonLd } from './jsonld.ts'

const { quad } = DataFactory

const inOneGraph = (quads: Quad[]) => new Store(quads.map(({ subject, predicate, object }) => quad(subject, predicate, object)))

/* In a dataset of their own, whatever the graph they are published in. The folder is as far from src as from dist */
export const PUBLISHED: Store = new Store(['file', 'page', 'resource', 'site']
  .flatMap((name) => [...inOneGraph(new Parser().parse(readFileSync(new URL(`../../shapes/${name}/shapes.trig`, import.meta.url), 'utf8')))]))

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
}

/* At the address that they are published at */
export async function shapesOf(types: Types, address: string): Promise<Store> {
  const nodes = types.all.filter(({ isOwn }) => isOwn).flatMap(({ added, class: target, name, parents, refined }) => [
    {
      '@id': `${address}#${name}`,
      '@type': 'sh:NodeShape',
      class: target,
      property: [...refined, ...added].map(({ kind, label, max, min, path }) => ({
        path,
        name: label,
        /* A thing with an address can be on another site, so nothing here has to say its class */
        ...(!kind ? { nodeKind: 'sh:IRI' } : kind.datatypes.length > 1 ? { or: kind.datatypes.map((datatype) => ({ datatype })) } : { datatype: kind.datatypes[0] }),
        ...(min > 0 && { minCount: min }),
        ...(max < Infinity && { maxCount: max }),
      })),
    },
    ...(parents.length > 0 ? [{ '@id': target, subClassOf: parents.map((parent) => parent.class) }] : []),
  ])
  const ontology = { '@id': address, '@type': OWL.Ontology, imports: PUBLISHED.getObjects(null, OWL.versionIRI, null).map(({ value }) => value) }
  return inOneGraph(await readJsonLd({ '@context': CONTEXT, '@graph': [ontology, ...nodes] }))
}
