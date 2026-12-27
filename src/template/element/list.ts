/* The members of a collection, or of a series. A page shows them where its Markdown has the
   collection's name, as in {{ list article limit=5 }}: with a limit, the first members, then a
   link to the page that shows them all, if there is one. Search leaves such a list out, as
   it repeats what other pages have. */
import type { Collection } from '@rdf-link/object/page'
import type { IListReference } from '../../utils/markdown.ts'
import { html, optional } from '../../utils/markup.ts'
import type { View } from '../view.ts'
import members from './member.ts'

/* A series is in order. The items are given when only some of them show */
export function memberList(collection: Collection, view: View, items = members(collection, view)) {
  const { isPage, plural = isPage ? 'pages' : 'entries' } = view.site.kindOf(collection)
  if (items.length === 0) return html`<p>No ${plural} yet.</p>`
  return view.site.asSeries(collection) ? html`<ol>${items}</ol>` : html`<ul>${items}</ul>`
}

export default function list({ name, limit }: IListReference, view: View) {
  const { site, text } = view
  /* Checked to be there */
  const collection = site.collection(name)
  if (!collection) return null

  // Defaults
  const items = members(collection, view)
  const shown = items.slice(0, limit)
  const { plural } = site.kindOf(collection)
  const allUrl = shown.length < items.length && site.placeOf(collection)
  const allText = plural ? `All ${plural}` : `See all in ${text(collection.title)}`

  // Template
  return html`<div class="list" data-pagefind-ignore>
${memberList(collection, view, shown)}
${optional`<p><a href="${allUrl}">${allText}</a></p>`}
</div>
`
}
