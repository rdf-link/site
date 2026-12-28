/* Reads JSON-LD, whose context this package has: nothing is loaded, and anything that the context
   doesn't cover is an error, rather than left out. */
import jsonld from 'jsonld'
import { DataFactory, type Quad, type Quad_Object } from 'n3'

const { blankNode, literal, namedNode, quad } = DataFactory

/* In the order that they are written, which that of the site's own data shows in */
export async function readJsonLd(document: object): Promise<Quad[]> {
  const quads = await jsonld.toRDF(document, { documentLoader, safe: true }).catch((error) => {
    throw new Error(`${error.message}${error.details?.event ? ` ${JSON.stringify(error.details.event.details)}` : ''}`, { cause: error })
  })
  return quads.map(({ subject, predicate, object, graph }) =>
    quad(term(subject) as Quad['subject'], namedNode(predicate.value), term(object), graph.termType === 'DefaultGraph' ? undefined : term(graph) as Quad['graph']))
}

/* Its terms only have the values of those of RDF/JS */
function term(of: { termType: string, value: string, language?: string, datatype?: { value: string } }): Quad_Object {
  if (of.termType === 'NamedNode') return namedNode(of.value)
  if (of.termType === 'BlankNode') return blankNode(of.value.replace(/^_:/, ''))
  return literal(of.value, of.language || namedNode(of.datatype!.value))
}

const documentLoader = async (url: string): Promise<never> => { throw new Error(`${url} is not loaded`) }
