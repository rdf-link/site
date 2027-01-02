/* The knowledge graph of a site: its entries read as JSON-LD, with their context. Each is in the graph
   of the page where it has its address, a collection in that of the page that shows it, and the rest
   in that of the homepage, for the Turtle of each page to say what is there. */
import { XSD } from '@rdf-link/vocabulary'
import { DataFactory, Store } from 'n3'
import { propertiesOf, type Property, type Type, type Types } from '../model/mod.ts'
import type { IEntry, Names, Values } from '../read/mod.ts'
import { withSeconds } from '../utils/date.ts'
import { SiteError } from '../utils/error.ts'
import { list } from '../utils/list.ts'
import { isObject } from '../utils/object.ts'
import { contextOf } from './context.ts'
import { readJsonLd } from './jsonld.ts'

const { quad } = DataFactory

export interface IGraph {
  /* All of it */
  data: Store
  /* By the page where it is, by its address */
  byPage: ReadonlyMap<string, Store>
}

/* What only this package needs to know, which no Turtle says: what the models call internal */
const INTERNAL = 'urn:x-package:internal'

export async function graphOf(entries: IEntry[], types: Types, names: Names, language: unknown): Promise<IGraph> {
  /* Without what is left empty, and with the addresses that names stand for. A context gives a key a single
     datatype, so this says which dates have a time */
  const written = (values: Values, properties: Map<string, Property>): Values => Object.fromEntries(Object.entries(values).flatMap(([key, value]) => {
    const property = properties.get(key)
    const one = (item: unknown): unknown => {
      if (isObject(item) && !property?.kind) return written(item, propertiesOf(property?.classes ?? [], types))
      if (property?.datatype === 'Date' && String(item).includes('T')) return { '@value': withSeconds(String(item)), '@type': XSD.dateTime }
      return property && !property.kind ? names.idOf(String(item), property.classes[0]!) : item
    }
    if (value === null || value === undefined) return []
    return [[key, Array.isArray(value) ? value.filter((item) => item !== null && item !== undefined).map(one) : one(value)]]
  }))

  const { uri } = names.namespace
  const shownOn = pagesOfCollections(entries, names)
  const graphs = new Map<string, object[]>()
  const add = (graph: string, node: object) => graphs.set(graph, [...graphs.get(graph) ?? [], node])
  for (const { id, type, values: { id: _id, type: also, language: own, ...values } } of entries) {
    const page = type.isInternal ? INTERNAL : id.startsWith(uri) ? id.replace(/#.*$/, '') : shownOn.get(id) ?? uri
    const node = {
      /* The language of the texts that don't say theirs */
      '@context': { '@language': String(own || language || 'und') },
      id,
      /* The context is that of the first */
      type: [type.name, ...classesAbove(type), ...list(also).flatMap((name) => types.get(String(name))?.class ?? []).filter((address) => address !== type.class)],
    }
    const all = Object.entries(written({ language: own, ...values }, type.properties))
    const isInternal = ([key]: [string, unknown]) => !type.isInternal && type.properties.get(key)?.isInternal === true
    add(page, { ...node, ...Object.fromEntries(all.filter((one) => !isInternal(one))) })
    if (all.some(isInternal)) add(INTERNAL, { ...node, ...Object.fromEntries(all.filter(isInternal)) })
  }
  const document = { '@context': contextOf(types), '@graph': [...graphs].map(([graph, nodes]) => ({ id: graph, '@graph': nodes })) }
  const quads = await readJsonLd(document).catch((error) => { throw new SiteError(`The site can't be read as RDF: ${error.message}`, { cause: error }) })

  const data = new Store()
  const byPage = new Map([...graphs.keys()].filter((graph) => graph !== INTERNAL).map((page) => [page, new Store()]))
  for (const { subject, predicate, object, graph } of quads) {
    const triple = quad(subject, predicate, object)
    data.addQuad(triple)
    byPage.get(graph.value)?.addQuad(triple)
  }
  return { data, byPage }
}

/* The page that shows each collection: its own, or for a series without one, that of a collection of them */
function pagesOfCollections(entries: IEntry[], names: Names): Map<string, string> {
  const shown = new Map<string, string>()
  const add = (collection: string, page: string) => { if (!shown.has(collection)) shown.set(collection, page) }
  for (const { id, type, values: { collection, format, versionOf } } of entries) {
    if (type.is('CollectionPage') && list(format).includes('html') && !versionOf) for (const name of list(collection)) add(names.idOf(String(name), 'Collection'), id)
  }
  const series = new Set(entries.filter(({ type }) => type.is('PageSeries')).map(({ id }) => id))
  for (const { id, values: { member } } of entries) {
    const page = shown.get(id)
    if (page) for (const one of list(member).map(String)) if (series.has(one)) add(one, page)
  }
  return shown
}

/* Those of the base that a type of the site's own is a subclass of, as others only know them */
const classesAbove = (type: Type): string[] => (type.isOwn ? type.parents.flatMap((parent) => (parent.isOwn ? classesAbove(parent) : [parent.class])) : [])
