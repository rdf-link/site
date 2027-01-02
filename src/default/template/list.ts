/* The members of a collection, or of a series. A page shows them where its Markdown has the
   collection's name, as in {{ list article limit=5 }}: with a limit, the first members, then a
   link to the page that shows them all, if there is one. Search leaves such a list out, as
   it repeats what other pages have. */
import { PageSeries, type Collection, type Page } from '../../object/page/mod.ts'
import { placeOf, queryOf } from '../../site/mod.ts'
import type { IOptions } from '../../utils/markdown.ts'
import { html } from '../../utils/markup.ts'
import queryList from './element/query-list.ts'
import members from './element/member.ts'
import { pluralOf } from './element/plural.ts'
import typeFiles from './element/type-files.ts'
import { link, type View } from '../../view/mod.ts'

/* A series is in order. The items are given when only some of them show */
export function memberList(collection: Collection, view: View, items = members(collection, view)) {
  const type = view.types.memberTypeOf(collection)
  const plural = pluralOf(type) ?? (type?.is('Page') ? 'pages' : 'entries')
  if (items.length === 0) return html`<p>No ${plural} yet.</p>`
  return collection instanceof PageSeries ? html`<ol>${items}</ol>` : html`<ul>${items}</ul>`
}

export default function list(_page: Page, view: View, { of = '', limit, ...others }: IOptions) {
  const { publication: { leftOut }, report, site, text, types } = view
  const collection = site.collection(of)
  /* Nothing for a default one that the site removes, as a default page can list it */
  if (!collection && leftOut.has(`collection:${of}`)) return undefined
  if (!collection) return report(`lists ${of || 'nothing'}, which is not a collection, or a series, of this site`)
  const query = queryOf(collection)
  const parameters = Object.keys(query?.parameters ?? {})
  for (const name of Object.keys(others).filter((other) => !parameters.includes(other))) report(`lists ${of} with ${name}, but only ${['limit', ...parameters].join(', ')} can follow its name`)
  if (limit !== undefined && !/^[1-9]\d*$/.test(limit)) report(`lists ${of} with limit=${limit}, which must be a whole number, from 1`)

  // Defaults
  const plural = pluralOf(types.memberTypeOf(collection))
  const all = placeOf(collection, site) !== undefined && link(collection, view, { text: plural ? `All ${plural}` : `See all in ${text(collection.title)}` })
  /* As in YAML, a number is one */
  const values = Object.fromEntries(Object.entries(others).map(([name, value = '']) => [name, /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value]))
  /* The page of the collection has its own values, rather than those given here */
  if (query) return queryList(collection, query, view, { all: Object.keys(values).length === 0 && all, limit, values })
  const items = members(collection, view)
  const shown = items.slice(0, limit === undefined ? undefined : Number(limit))
  const hasMore = shown.length < items.length

  // Template
  return html`<div class="list" data-pagefind-ignore>${typeFiles(types.memberTypeOf(collection))}
${memberList(collection, view, shown)}
${hasMore && all && html`<p>${all}</p>`}
</div>
`
}
