/* The members of a collection, or of a series, each with the template of its
   class. A page shows them where its Markdown has the collection's name, as in
   {{ list article limit=5 }}: with a limit, the first members, then a link to
   the page that shows them all, if there is one. Search leaves such a list out, as
   it repeats what other pages have.

   Each class with a template here is an entry in MEMBERS: what its members are,
   and the template of one of them. Any other is a declared type of page, or a
   type, or the full address of a class, for the site's own data, which entry.ts
   shows. */
import { byDateIssued } from '../../utils/date.ts'
import { html, optional, type Markup } from '../../utils/markup.ts'
import type { ClassAddress, IAuthor, ICollection, IHtmlValue, IListReference, IPage, ISeries, ISite, MemberType } from '../../type/mod.ts'
import { BOOKMARKS_PAGE } from '../defaults/bookmarks.ts'
import entry from './entry.ts'
import { datedLink, linkItem } from './link-list.ts'

type DefaultType = Exclude<MemberType, ClassAddress>

interface IMembers {
  /* What several are called */
  plural: string
  items(site: ISite, page: IPage): Markup[]
}

const members = <Member>(plural: string, all: (site: ISite) => Member[], item: (member: Member, page: IPage) => Markup): IMembers =>
  ({ plural, items: (site, page) => all(site).map((member) => item(member, page)) })

/* The types of page that aren't declared */
export const PAGE_TYPES: string[] = ['Article', 'CollectionPage', 'Page'] satisfies DefaultType[]

/* The pages of a type, newest first, without those that serve another purpose */
const pagesOf = (type: string) => (site: ISite) => site.pages
  .filter((page) => page.type === type && ![site.feed, site.robots, site.notFoundPage].includes(page) && page.url !== BOOKMARKS_PAGE.url)
  .sort(byDateIssued)

const pageItem = (member: IPage, page: IPage) => linkItem({ ...datedLink(member), isCurrent: member === page })

const authorItem = ({ authorName, url }: IAuthor) => html`<li>${named(authorName, url)}</li>`

const seriesItem = ({ title, description, url }: ISeries) => html`<li>${named(title, url)}${optional`<p>${description}</p>`}</li>`

/* Only linked when there is a page for it */
const named = (name: string, url: string | null | undefined): IHtmlValue => (url ? html`<a href="${url}">${name}</a>` : name)

const MEMBERS: Record<DefaultType, IMembers> = {
  Article: members('articles', pagesOf('Article'), pageItem),
  Author: members('authors', (site) => site.authors, authorItem),
  CollectionPage: members('collection pages', pagesOf('CollectionPage'), pageItem),
  Link: members('links', (site) => site.ownLinks, ({ title, url, dateReferenced }) => linkItem({ title, url, date: dateReferenced })),
  Page: members('pages', pagesOf('Page'), pageItem),
  PageSeries: members('series', (site) => site.series, seriesItem),
}

/* Their names in memberType */
export const MEMBER_TYPES = Object.keys(MEMBERS)

const isSeries = (collection: ICollection | ISeries): collection is ISeries => 'pages' in collection

/* The entry of the collection's class, if it has one */
const membersOf = (collection: ICollection | ISeries) =>
  (isSeries(collection) || collection.entries ? undefined : MEMBERS[collection.memberType as DefaultType])

export function itemsOf(site: ISite, page: IPage, collection: ICollection | ISeries): Markup[] {
  if (isSeries(collection)) return collection.pages.map((member) => pageItem(member, page))
  return collection.entries?.map((item) => entry(site, page, item, collection.type))
    ?? membersOf(collection)?.items(site, page)
    ?? pagesOf(collection.memberType)(site).map((member) => pageItem(member, page))
}

/* The members of a collection that are pages, for the feed */
export function pagesIn(site: ISite, name: string): IPage[] {
  const collection = site.collection(name)
  if (!collection) return []
  if (isSeries(collection)) return collection.pages
  const isPages = PAGE_TYPES.includes(collection.memberType) || site.type(collection.memberType)?.subClassOf === 'Page'
  return isPages ? pagesOf(collection.memberType)(site) : []
}

/* A series is in order. The items are given when only some of them show */
export function memberList(site: ISite, page: IPage, collection: ICollection | ISeries, items = itemsOf(site, page, collection)) {
  if (items.length === 0) return html`<p>No ${membersOf(collection)?.plural ?? ('entries' in collection ? 'entries' : 'pages')} yet.</p>`
  return isSeries(collection) ? html`<ol>${items}</ol>` : html`<ul>${items}</ul>`
}

export default function list(site: ISite, page: IPage, { name, limit }: IListReference) {
  /* Checked to be there */
  const collection = site.collection(name)
  if (!collection) return null

  // Defaults
  const items = itemsOf(site, page, collection)
  const shown = items.slice(0, limit)
  const plural = membersOf(collection)?.plural
  const allUrl = shown.length < items.length && collection.url
  const allText = plural ? `All ${plural}` : `See all in ${collection.title}`

  // Template
  return html`<div class="list" data-pagefind-ignore>
${memberList(site, page, collection, shown)}
${optional`<p><a href="${allUrl}">${allText}</a></p>`}
</div>
`
}
