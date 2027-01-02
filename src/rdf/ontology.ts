/* What the ontologies say of the properties whose values are in order: that each has a list. */
import { readFileSync } from 'node:fs'
import { RDF, RDFS } from '@rdf-link/vocabulary'
import { Parser, Store } from 'n3'

/* The folder is as far from src as from dist */
const ONTOLOGIES = new Store(['file', 'page', 'resource', 'site'].flatMap((name) => new Parser().parse(readFileSync(new URL(`../../ontology/${name}.trig`, import.meta.url), 'utf8'))))

/* By their addresses */
export const LISTS: ReadonlySet<string> = new Set(ONTOLOGIES.getSubjects(RDFS.range, RDF.List, null).map(({ value }) => value))
