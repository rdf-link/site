/* The knowledge graph of a site: its entries read as JSON-LD, with their context. Each is in the graph
   of the page where it has its address, such as an author in that of /authors, or else in that of
   the homepage, for the Turtle of each page to say what is there. */
import { XSD } from '@rdf-link/vocabulary'
import { DataFactory, Store } from 'n3'
import type { IEntry, INamespace, Values } from '../read/mod.ts'
import { withSeconds } from '../utils/date.ts'
import { SiteError } from '../utils/error.ts'
import { isObject } from '../utils/object.ts'
import { readJsonLd } from './jsonld.ts'
import { termsFor, valueTypeOf, type Context } from './context.ts'

const { quad } = DataFactory

export interface IGraph {
  /* All of it */
  data: Store
  /* By the page where it is, by its address */
  byPage: ReadonlyMap<string, Store>
}

/* What only this package needs to know, which no Turtle says: the formats, which are the same for every
   site, what its search calls the properties that it filters by, and what each file is made from */
const PACKAGE_ONLY = 'urn:x-package:only'
const PACKAGE_FILES = ['data/format.yml', 'data/search-filter.yml']

export async function graphOf(entries: IEntry[], context: Context, namespace: INamespace, language: unknown): Promise<IGraph> {
  const graphs = new Map<string, object[]>()
  const add = (graph: string, node: object) => graphs.set(graph, [...graphs.get(graph) ?? [], node])
  for (const { file, id, values: { id: _name, language: own, source, type, ...values } } of entries) {
    const page = PACKAGE_FILES.includes(file) ? PACKAGE_ONLY : id.startsWith(namespace.uri) ? id.replace(/#.*$/, '') : namespace.uri
    add(page, {
      /* The language of the texts that don't say theirs */
      '@context': { '@language': String(own || language || 'und') },
      id,
      type,
      ...written({ language: own, ...values }, termsFor(context, [type].flat()[0])),
    })
    if (source) add(PACKAGE_ONLY, { id, source })
  }
  const document = { '@context': { '@base': namespace.uri, ...context }, '@graph': [...graphs].map(([graph, nodes]) => ({ id: graph, '@graph': nodes })) }
  const quads = await readJsonLd(document).catch((error) => { throw new SiteError(`The site can't be read as RDF: ${error.message}`, { cause: error }) })

  const data = new Store()
  const byPage = new Map([...graphs.keys()].filter((graph) => graph !== PACKAGE_ONLY).map((page) => [page, new Store()]))
  for (const { subject, predicate, object, graph } of quads) {
    const triple = quad(subject, predicate, object)
    data.addQuad(triple)
    byPage.get(graph.value)?.addQuad(triple)
  }
  return { data, byPage }
}

/* Without what is left empty. A context gives a key a single type, so this says which dates have a
   time */
function written(values: Values, terms: Context): Values {
  return Object.fromEntries(Object.entries(values).flatMap(([key, value]) => {
    const isDate = valueTypeOf(terms, terms[key]) === XSD.date
    const one = (item: unknown): unknown => {
      if (isDate && String(item).includes('T')) return { '@value': withSeconds(String(item)), '@type': XSD.dateTime }
      return isObject(item) && valueTypeOf(terms, terms[key]) !== '@language' ? written(item, terms) : item
    }
    if (value === null || value === undefined) return []
    return [[key, Array.isArray(value) ? value.filter((item) => item !== null && item !== undefined).map(one) : one(value)]]
  }))
}

