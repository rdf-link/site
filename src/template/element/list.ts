/* The members of a collection, or of a series, each with the template of its
   class. A page shows them where its Markdown has the collection's name, as in
   {{ list article limit=5 }}: with a limit, the first members, then a link to
   the page that shows them all, if there is one. Search leaves such a list out, as
   it repeats what other pages have.

   Their order is that of site.members. */
import type { Author, Collection, Link, Page, PageSeries } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import type { Website } from '../../object/mod.ts'
import { textIn } from '../../utils/language.ts'
import { html, optional, type Markup } from '../../utils/markup.ts'
import { titleOf } from '../../utils/order.ts'
import { isSame } from '../../utils/same.ts'
import type { IHtmlValue, IListReference } from '../../type/mod.ts'
import entry from './entry.ts'
import { datedLink, linkItem, linkTo } from './link-list.ts'

/* What several are called, by the class of the members */
const PLURALS: Record<string, string> = {
  [PAGE.Article]: 'articles',
  [PAGE.Author]: 'authors',
  [PAGE.CollectionPage]: 'collection pages',
  [PAGE.Link]: 'links',
  [PAGE.Page]: 'pages',
  [PAGE.PageSeries]: 'series',
}

const pageItem = (site: Website, page: Page) => (member: Page) => linkItem({ ...datedLink(site)(member), isCurrent: isSame(member, page) })

/* Only linked when there is a page for it */
const named = (name: string | undefined, url: string | undefined): IHtmlValue => (url ? html`<a href="${url}">${name}</a>` : name)

/* The template of a member, by the class of the members */
const ITEMS: Record<string, (site: Website, member: any) => Markup> = {
  [PAGE.Author]: (site, author: Author) => html`<li>${named(author.name, site.placeOf(author))}</li>`,
  [PAGE.Link]: (site, link: Link) => linkItem({ ...linkTo(site, link), date: link.dateReferenced }),
  [PAGE.PageSeries]: (site, series: PageSeries) =>
    html`<li>${named(titleOf(series), site.placeOf(series))}${optional`<p>${titleOf({ title: series.description })}</p>`}</li>`,
}

export function itemsOf(site: Website, page: Page, collection: Collection): Markup[] {
  const item = ITEMS[site.memberTypeOf(collection) ?? '']
  return site.members(collection).map((member) => {
    if (item) return item(site, member)
    return site.hasPages(collection) ? pageItem(site, page)(member) : entry(site, page, member)
  })
}

/* A series is in order. The items are given when only some of them show */
export function memberList(site: Website, page: Page, collection: Collection, items = itemsOf(site, page, collection)) {
  if (items.length === 0) return html`<p>No ${PLURALS[site.memberTypeOf(collection) ?? ''] ?? (site.hasPages(collection) ? 'pages' : 'entries')} yet.</p>`
  return site.asSeries(collection) ? html`<ol>${items}</ol>` : html`<ul>${items}</ul>`
}

export default function list(site: Website, page: Page, { name, limit }: IListReference) {
  /* Checked to be there */
  const collection = site.collection(name)
  if (!collection) return null

  // Defaults
  const items = itemsOf(site, page, collection)
  const shown = items.slice(0, limit)
  const plural = PLURALS[site.memberTypeOf(collection) ?? '']
  const allUrl = shown.length < items.length && site.placeOf(collection)
  const allText = plural ? `All ${plural}` : `See all in ${textIn(collection.title, page.languageTag)}`

  // Template
  return html`<div class="list" data-pagefind-ignore>
${memberList(site, page, collection, shown)}
${optional`<p><a href="${allUrl}">${allText}</a></p>`}
</div>
`
}
