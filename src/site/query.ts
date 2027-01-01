/* The query of a dynamic collection, whose results are its members. */
import { LiteralAs, OptionalFrom } from '@rdfjs/wrapper'
import type { Collection } from '@rdf-link/object/page'
import type { ParameterValue } from '../utils/sparql.ts'
import { PAGE, RESOURCE } from '../vocabulary/mod.ts'

export interface IQuery {
  /* The address of the endpoint that answers it */
  endpoint: string | undefined
  /* The query itself, in SPARQL */
  text: string
  /* By name. One that is null is for the reader to give */
  parameters: Record<string, ParameterValue | null>
}

/* None for a collection whose members are of the site */
export function queryOf(collection: Collection): IQuery | undefined {
  const text = OptionalFrom.subjectPredicate(collection, PAGE.query, LiteralAs.string)
  if (text === undefined) return undefined
  return {
    endpoint: OptionalFrom.subjectPredicate(collection, PAGE.endpoint, (endpoint) => OptionalFrom.subjectPredicate(endpoint, RESOURCE.url, LiteralAs.string)),
    text,
    parameters: OptionalFrom.subjectPredicate(collection, PAGE.parameter, ({ value }) => JSON.parse(value)) ?? {},
  }
}
