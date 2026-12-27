/* What the files of the data folder can have, but for a site's own: see own-type.ts. */
import { Author as AuthorObject, Collection as CollectionObject, Link as LinkObject, Page as PageObject, PageSeries as PageSeriesObject } from '@rdf-link/object/page'
import { PAGE } from '@rdf-link/vocabulary'
import { entriesOf } from '../utils/object.ts'
import type { Check } from './rule.ts'
import { derived, many, optional, ordered, required } from './property.ts'
import { Shape } from './shape.ts'
import { Day, FileAt, Icon, LinkAddress, MemberType, PageAt, PageText, PlainMarkdown, Reference, Tag, Text } from './value.ts'

/* In data/author.yml */
export const Author = new Shape(AuthorObject, PAGE.Author, {
  authorName: required(PAGE.authorName, Text, 'name'),
  authorPicture: optional(PAGE.authorPicture, FileAt, 'picture'),
  authorBio: optional(PAGE.authorBio, PlainMarkdown, 'bio'),
  authorLink: many(PAGE.authorLink, Reference, 'links'),
  authorOf: derived(PAGE.authorOf),
})

/* A link to a page of the site has the title of the page */
const hasTitle: Check = (name, value, { pages }) => {
  const { title, url } = entriesOf(value)
  return title || !url || pages.has(url) ? [] : [`${name}: title is missing`]
}

/* In data/link.yml */
export const Link = new Shape(LinkObject, PAGE.Link, {
  title: optional(PAGE.title, PageText),
  url: required(PAGE.url, LinkAddress),
  icon: optional(PAGE.icon, Icon),
  tag: many(PAGE.tag, Tag, 'tags'),
  dateReferenced: optional(PAGE.dateReferenced, Day),
}, hasTitle)

/* In data/collection.yml */
export const Collection = new Shape(CollectionObject, PAGE.Collection, {
  title: required(PAGE.title, PageText),
  description: optional(PAGE.description, PageText),
  /* The name of a type, or the full address of a class */
  memberType: required(PAGE.memberType, MemberType, 'memberTypes'),
  member: derived(PAGE.member),
})

/* Pages to read in order, in data/page-series.yml */
export const PageSeries = new Shape(PageSeriesObject, PAGE.PageSeries, {
  title: required(PAGE.title, PageText),
  description: optional(PAGE.description, PageText),
  page: ordered(PAGE.page, PageAt, 'pages'),
})

/* What everything in the site's own data can have, with what its type declares */
export const Entry = new Shape(PageObject, PAGE.Page, {
  title: required(PAGE.title, PageText),
  description: optional(PAGE.description, PageText),
  url: optional(PAGE.url, LinkAddress),
})
