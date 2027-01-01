/* Writes a graph as Turtle. */
import type { Site } from '@rdf-link/object/site'
import { NS } from '@rdf-link/vocabulary'
import { type BlankNode, type NamedNode, type Quad, type Quad_Object, Store, type Term, Writer as TurtleSyntax } from 'n3'
import { NAMESPACES } from '../vocabulary/mod.ts'

const PREFIXES: Record<string, string> = {
  ...Object.fromEntries([NS.ADMS, NS.DC, NS.OWL, NS.RDFS, NS.XSD].map(({ prefix, iri }) => [prefix, iri])),
  ...NAMESPACES,
  /* As the shapes themselves have it */
  sh: NS.SHACL.iri,
}

/* By subject. A blank node that a single thing refers to is written in its place, and lists as
   lists */
export function turtle(graph: Store, { namespacePrefix, url }: Site): string {
  const data = new Store([...graph] as Quad[])
  const lists = data.extractLists({ remove: true })
  const used = new Set([...data].flatMap(({ subject, predicate, object }) => [subject, predicate, object, ...('datatype' in object ? [object.datatype] : [])]
    .map(({ value }) => value)).concat(Object.values(lists).flat().map(({ value }) => value)))
  const isUsed = (iri: string) => [...used].some((value) => value.startsWith(iri))
  /* The site has its own, unless it is the same as one of those */
  const prefixes = { ...namespacePrefix && { [namespacePrefix]: `${url}/` }, ...PREFIXES }
  const writer = new TurtleSyntax({ prefixes: Object.fromEntries(Object.entries(prefixes).filter(([, iri]) => isUsed(iri))) })
  const isInline = (term: Term) => term.termType === 'BlankNode' && data.countQuads(null, null, term, null) === 1

  const written = (term: Term): Quad_Object => {
    const members = lists[term.value]
    if (term.termType === 'BlankNode' && members) return writer.list(members.map((member) => written(member as Term)))
    if (term.termType !== 'BlankNode') return term as Quad_Object
    /* In a list, or of a single thing */
    if (!isInline(term) && data.countQuads(null, null, term, null) > 0) return term as Quad_Object
    return writer.blank(data.getQuads(term as BlankNode, null, null, null).map(({ predicate, object }) => ({ predicate: predicate as NamedNode, object: written(object) })))
  }

  const inLists = new Set(Object.values(lists).flat().filter(({ termType }) => termType === 'BlankNode').map(({ value }) => value))
  for (const subject of data.getSubjects(null, null, null)) {
    if (isInline(subject) || inLists.has(subject.value)) continue
    for (const { predicate, object } of data.getQuads(subject, null, null, null) as Quad[]) writer.addQuad(subject, predicate, written(object))
  }

  let text = ''
  /* Called at once, as it writes to no stream */
  writer.end((error, result) => {
    if (error) throw error
    text = result ?? ''
  })
  return text.trimEnd()
}
