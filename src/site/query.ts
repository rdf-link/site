/* The query of a collection that has one, whose results are its members. */
import type { Collection, QueryParameter } from '../object/page/mod.ts'

export interface IQuery {
  /* The address of the endpoint that answers it */
  endpoint: string | undefined
  /* The query itself, in SPARQL */
  text: string
  /* By name. One that is null is for the reader to give */
  parameters: Record<string, QueryParameter>
}

/* None for a collection whose members are of the site */
export function queryOf({ endpoint, parameters = {}, query }: Collection): IQuery | undefined {
  return query === undefined ? undefined : { endpoint: endpoint?.url, text: query, parameters }
}
