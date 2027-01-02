/* A collection whose members are the results of a query, which asset/js/query-list.ts runs in the
   browser. A parameter without a value is for the reader to give. */
import type { Collection } from '../../../object/page/mod.ts'
import { attributes, html, type IHtmlValue } from '../../../utils/markup.ts'
import { parametersIn, type ParameterValue } from '../../../utils/sparql.ts'
import type { IQuery } from '../../../site/mod.ts'
import { pluralOf } from './plural.ts'
import typeFiles from './type-files.ts'
import type { View } from '../../../view/mod.ts'

interface IQueryListOptions {
  /* The values given where it is shown, by the names of parameters */
  values?: Record<string, ParameterValue>
  limit?: string | undefined
  pageSize?: number | undefined
  /* A link to all of them, for when there are more than the limit */
  all?: IHtmlValue
}

export default function queryList(collection: Collection, { endpoint, parameters, text: query }: IQuery, view: View, { all, limit, pageSize, values }: IQueryListOptions = {}) {
  // Defaults
  const { publication: { unusedTemplates }, types } = view
  const given = { ...parameters, ...values }
  const type = types.memberTypeOf(collection)
  /* By the results, in the browser */
  if (type?.template) unusedTemplates.delete(type.template)

  // Template
  return html`${typeFiles(type)}<query-list data-pagefind-ignore${attributes({
    endpoint,
    query,
    /* In the order of the query */
    parameter: Object.fromEntries(parametersIn(query).flatMap((name) => (Object.hasOwn(given, name) ? [[name, given[name]]] : []))),
    type: type?.name,
    plural: pluralOf(type),
    'order-by': collection.orderBy?.map(({ isDescending, orderProperty }) => ({ orderProperty, isDescending })),
    limit,
    'page-size': pageSize,
  })}>
<noscript><p>This list needs JavaScript.</p></noscript>
${all && html`<p class="all" hidden>${all}</p>`}
</query-list>
<script src="/js/query-list.js" type="module"></script>`
}
