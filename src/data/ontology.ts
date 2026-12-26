/* What the ontologies, in the ontology folder, say of the values of each property: its
   range, which Turtle is written with. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { Parser } from 'n3'

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const RDFS = 'http://www.w3.org/2000/01/rdf-schema#'

/* The same place from src and from dist */
const FOLDER = path.join(import.meta.dirname, '../../ontology')

const quads = ['file', 'page', 'site'].flatMap((name) => new Parser().parse(readFileSync(path.join(FOLDER, `${name}.ttl`), 'utf8')))

const objectsOf = (predicate: string) => quads.filter((quad) => quad.predicate.value === predicate)
  .map(({ subject, object }): [string, string] => [subject.value, object.value])

/* The range of each property, by its full address */
export const RANGES = new Map(objectsOf(`${RDFS}range`))

/* The classes whose members the ontologies list, such as those of a page's status */
export const LISTED_CLASSES = new Set(objectsOf(`${RDF}type`).map(([, type]) => type).filter((type) => type.startsWith('https://ns.rdf.link/')))
