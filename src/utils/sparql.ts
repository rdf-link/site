/* The parameters of a SPARQL query: the variables written with a $, such as $place, that it is given a value
   for. One is put in as an RDF term, so that whatever it has can't be anything else of the query. */
import { XSD } from '@rdf-link/vocabulary'

export type ParameterValue = string | number | boolean

/* What can't have a parameter in it, which is left as it is: strings, IRIs and comments. Or else the
   name of one */
const TOKENS = /"""(?:[^"\\]|\\[\s\S]|"(?!""))*"""|'''(?:[^'\\]|\\[\s\S]|'(?!''))*'''|"(?:[^"\\\r\n]|\\.)*"|'(?:[^'\\\r\n]|\\.)*'|<[^<>"{}|^`\\\s]*>|#[^\r\n]*|\$([\p{L}\p{N}_]+)/gu

/* In the order that they are first used in */
export const parametersIn = (query: string): string[] => [...new Set([...query.matchAll(TOKENS)].flatMap(([, name]) => name ?? []))]

/* One whose results are RDF */
export const isConstruct = (query: string): boolean => /\bCONSTRUCT\b/i.test(query.replace(TOKENS, ' '))

export const withParameters = (query: string, values: Record<string, ParameterValue>): string =>
  query.replace(TOKENS, (token, name?: string) => (name !== undefined && Object.hasOwn(values, name) ? literal(values[name]!) : token))

const ESCAPES: Record<string, string> = { '\\': '\\\\', '"': '\\"', '\n': '\\n', '\r': '\\r' }

function literal(value: ParameterValue): string {
  const text = `"${String(value).replace(/[\\"\n\r]/g, (character) => ESCAPES[character]!)}"`
  if (typeof value === 'string') return text
  return `${text}^^<${typeof value === 'boolean' ? XSD.boolean : Number.isInteger(value) ? XSD.integer : XSD.double}>`
}
