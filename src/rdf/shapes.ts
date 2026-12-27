/* The shapes that the RDF of a site has to conform to, in SHACL: those of @rdf-link/shapes, for
   what every site has, and one for each of the site's own types, which are published with
   its Turtle, and import the others. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { OWL, PAGE, RDF, RDFS, SHACL, XSD } from '@rdf-link/vocabulary'
import { DataFactory, Parser, Store, type Quad_Object, type Quad_Subject, type Term } from 'n3'
import { SHAPES } from '../content/mod.ts'
import type { Datatype, IPropertyEntry, ISiteData, ValueClass } from '../type/mod.ts'
import { absoluteUrl } from '../utils/url.ts'
import { inWords } from '../utils/words.ts'
import { kindOf } from './declared.ts'

const { blankNode, literal, namedNode, quad } = DataFactory

/* In a dataset of their own, whatever the graph they are published in */
export const PUBLISHED: Store = new Store(['file', 'page', 'site']
  .flatMap((name) => new Parser().parse(readFileSync(fileURLToPath(import.meta.resolve(`@rdf-link/shapes/${name}`)), 'utf8')))
  .map(({ subject, predicate, object }) => quad(subject, predicate, object)))

/* What each value has to be: a literal with one of these datatypes, or else a thing with an
   address. It can be on another site, so nothing here has to say its class */
const LITERALS: Record<Datatype | ValueClass, string[]> = {
  Boolean: [XSD.boolean],
  Date: [XSD.date, XSD.dateTime],
  File: [],
  Integer: [XSD.integer],
  Markdown: [XSD.string],
  Number: [XSD.double],
  Page: [],
  Text: [XSD.string],
  Url: [],
}

export function ownShapes(site: ISiteData): Store {
  const data = new Store()
  const add = (subject: Term, predicate: string, object: Term) => data.addQuad(subject as Quad_Subject, namedNode(predicate), object as Quad_Object)
  const address = absoluteUrl(site.config.url, SHAPES)
  const integer = (value: number) => literal(String(value), namedNode(XSD.integer))

  const listOf = (terms: Term[]): Term => terms.reduceRight<Term>((rest, first) => {
    const node = blankNode()
    add(node, RDF.first, first)
    add(node, RDF.rest, rest)
    return node
  }, namedNode(RDF.nil))

  const constrain = (datatypes: string[], node = blankNode()) => {
    const [datatype, ...others] = datatypes
    if (others.length > 0) add(node, SHACL.or, listOf(datatypes.map((one) => constrain([one]))))
    else if (datatype) add(node, SHACL.datatype, namedNode(datatype))
    else add(node, SHACL.nodeKind, namedNode(SHACL.IRI))
    return node
  }

  const addProperty = (shape: Term, path: string, name: string, datatypes: string[], { minCount, maxCount }: Pick<IPropertyEntry, 'minCount' | 'maxCount'>) => {
    const node = constrain(datatypes)
    add(shape, SHACL.property, node)
    add(node, SHACL.path, namedNode(path))
    add(node, SHACL.name, literal(name))
    if (minCount) add(node, SHACL.minCount, integer(minCount))
    if (maxCount) add(node, SHACL.maxCount, integer(maxCount))
    return node
  }

  add(namedNode(address), RDF.type, namedNode(OWL.Ontology))
  for (const version of PUBLISHED.getObjects(null, OWL.versionIRI, null)) add(namedNode(address), OWL.imports, version)

  for (const [name, { class: target, subClassOf, property }] of Object.entries(site.types)) {
    const shape = namedNode(`${address}#${name}`)
    add(shape, RDF.type, namedNode(SHACL.NodeShape))
    add(shape, SHACL.targetClass, namedNode(target))
    /* A page is one of Page too, whose shape has the rest */
    if (subClassOf) add(namedNode(target), RDFS.subClassOf, namedNode(PAGE.Page))
    else {
      for (const [path, label, minCount] of [[PAGE.title, 'title', 1], [PAGE.description, 'description', null]] as const) {
        add(addProperty(shape, path, label, [RDF.langString], { minCount }), SHACL.uniqueLang, literal('true', namedNode(XSD.boolean)))
      }
      addProperty(shape, PAGE.url, 'URL', [XSD.anyURI], { maxCount: 1 })
    }
    for (const [key, declared] of Object.entries(property ?? {})) addProperty(shape, declared.path, declared.label ?? inWords(key), LITERALS[kindOf(declared)], declared)
  }
  return data
}
