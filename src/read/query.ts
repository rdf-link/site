/* The collections whose members come from a query, and the script that runs it, which only a site with
   one has. */
import type { IEntries, IEntry } from './entries.ts'
import { isConstruct, parametersIn } from '../utils/sparql.ts'
import { entriesOf } from '../utils/object.ts'
import { suggestion } from '../utils/suggestion.ts'
import { placeOf } from './place.ts'

const SCRIPT = '/js/query-list.js'

/* One with any of what a query needs. A series has its own pages */
export const isQueried = ({ type, values: { endpoint, parameter, query } }: IEntry): boolean => type.is('Collection') && !type.is('PageSeries') && Boolean(endpoint || parameter || query)

export function withQueryScript(all: IEntries): IEntries {
  const { entries, names, types } = all
  if (!entries.some(isQueried) || entries.some(({ name }) => name === SCRIPT)) return all
  const values = { source: 'asset/js/query-list.ts' }
  return { ...all, entries: [...entries, { id: names.resolve(SCRIPT), type: types.get('File')!, file: 'data/asset.yml', name: SCRIPT, values, written: {}, level: 0 }] }
}

/* A query is named by its file, but is its text in RDF, which then has all that it takes to run it */
export const withQueries = (entries: IEntry[], queries: ReadonlyMap<string, string>): IEntry[] =>
  entries.map((entry) => (isQueried(entry) ? { ...entry, values: { ...entry.values, query: queries.get(String(entry.values.query)) } } : entry))

/* The queries are those of the query folder, by their files */
export function checkQueries({ entries }: IEntries, queries: ReadonlyMap<string, string>): string[] {
  const collections = entries.filter(isQueried)
  const endpoints = entries.filter(({ type }) => type.is('Endpoint'))
  const used = new Set(collections.map(({ values }) => values.query))
  const say = (entry: IEntry, found: string[]) => found.map((problem) => `${placeOf(entry)}: ${problem}`)
  return [
    ...endpoints.flatMap((entry) => say(entry, checkEndpoint(entry))),
    ...collections.flatMap((entry) => say(entry, checkQuery(entry, endpoints.map(({ name }) => name), queries))),
    ...[...queries.keys()].filter((file) => !used.has(file)).map((file) => `${file}: no collection has it as its query`),
  ]
}

/* It has to be somewhere that any browser can send a query to */
function checkEndpoint({ values: { url } }: IEntry): string[] {
  if (!url) return ['url is missing']
  return /^https?:\/\//.test(String(url)) ? [] : ['url must be a full address, such as https://example.org/sparql']
}

function checkQuery({ values: { endpoint, memberType, parameter, query } }: IEntry, endpoints: string[], queries: ReadonlyMap<string, string>): string[] {
  const missing = [
    ...Object.entries({ endpoint, memberType, query }).filter(([, value]) => !value).map(([key]) => `${key} is missing, for its members to come from a query`),
    ...(endpoint && !endpoints.includes(String(endpoint)) ? [`endpoint names ${endpoint}, which is not an endpoint of this site${suggestion(String(endpoint), endpoints)}`] : []),
  ]
  const text = queries.get(String(query))
  if (!query || text === undefined) return [...missing, ...(query ? [`query names ${query}, which is not there${suggestion(String(query), [...queries.keys()])}`] : [])]
  const names = parametersIn(text)
  return [
    ...missing,
    ...(isConstruct(text) ? [] : [`${query} must be a CONSTRUCT query, for its results to be RDF`]),
    ...Object.entries(entriesOf(parameter)).flatMap(([name, value]) => [
      ...(names.includes(name) ? [] : [`parameter: ${query} doesn't have $${name}${suggestion(name, names)}`]),
      ...(value !== null && typeof value === 'object' ? [`parameter: ${name} must be text, a number, true or false, or empty for the reader to give`] : []),
    ]),
  ]
}
