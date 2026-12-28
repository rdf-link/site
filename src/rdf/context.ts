/* The JSON-LD context of a site: default/context.yml, with what depends on the site. */
import type { IEntries } from '../read/mod.ts'
import { CONTEXT } from '../read/mod.ts'
import { list } from '../utils/list.ts'
import { SCHEMA, XSD } from '@rdf-link/vocabulary'

/* What a key stands for: a term alone, or with the type of its values */
export type Term = string | {
  '@id': string
  '@type'?: string
  '@container'?: '@language' | '@list'
  '@context'?: Context | [null, Context]
}

export type Context = Record<string, Term>

/* Something of the site's own data has its url as schema:url: see type/entry.ts */
const ENTRY: Context = { url: { '@id': SCHEMA.url, '@type': XSD.anyURI } }

export function contextOf({ data, namespace, types }: IEntries): Context {
  const context = JSON.parse(JSON.stringify(CONTEXT).replaceAll('{namespace}', namespace.uri).replaceAll('{prefix}', namespace.prefix)) as Context
  const formats = Object.fromEntries((data.format ?? []).flatMap(({ id, values }) => list(values.extension).map((extension) => [String(extension), id])))
  const filters = Object.fromEntries((data['search-filter'] ?? []).map(({ name, values }) => [name, String(values.id)]))
  return {
    ...withOwnNames(context),
    format: { ...context.format as object, '@context': formats } as Term,
    searchFilter: { ...context.searchFilter as object, '@context': filters } as Term,
    /* A class that no type has can still be that of the members of a collection */
    ...Object.fromEntries((data.collection ?? []).map(({ values }) => String(values.memberType)).filter((type) => type.startsWith('http')).map((type) => [type, { '@id': type, '@context': ENTRY }])),
    ...Object.fromEntries(types.map((type) => [type.name, {
      '@id': type.class,
      '@context': { ...(!type.isPage && ENTRY), ...Object.fromEntries(type.properties.map(({ name, term }) => [name, term])) } as Context,
    }])),
  }
}

/* The values of a key that starts from an empty context, such as author, are names of their own, which can be
   those of other keys. That leaves out the key itself too, so it is added */
function withOwnNames(context: Context, prefixes = context): Context {
  return Object.fromEntries(Object.entries(context).map(([key, term]) => {
    if (typeof term === 'string' || !term['@context']) return [key, term]
    const { '@context': inner, ...own } = term
    return [key, { ...own, '@context': Array.isArray(inner) ? [null, { ...inner[1], [key]: { ...own, '@id': fullAddress(own['@id'], prefixes) } }] : withOwnNames(inner, prefixes) }]
  }))
}

/* Of a term such as pageNs:author */
function fullAddress(term: string, context: Context): string {
  const [prefix = '', name] = term.split(':')
  const start = context[prefix]
  return name && typeof start === 'string' ? start + name : term
}

/* The terms of the keys that something of a type can have */
export function termsFor(context: Context, type: unknown): Context {
  const own = context[String(type)]
  return { ...context, ...(typeof own === 'object' && !Array.isArray(own['@context']) ? own['@context'] : {}) }
}

/* What the type of a key's values is, in full, such as http://www.w3.org/2001/XMLSchema#date */
export function valueTypeOf(context: Context, term: Term | undefined): string | undefined {
  if (typeof term !== 'object') return undefined
  if (term['@container'] === '@language') return '@language'
  return term['@type'] && fullAddress(term['@type'], context)
}

