/* The order that things show in, as RDF has none, but for its lists. */
import type { Author, Page } from '../object/page/mod.ts'
import type { ResourceDate } from '../object/resource/mod.ts'
import { textIn } from './language.ts'

/* A text in the language of the thing it is of, or else the first */
export const titleOf = ({ title, languageTag }: { title: Map<string, string>, languageTag?: string | undefined }) => textIn(title, languageTag)

/* What tells a page from its other versions too, outside of its own text */
export const nameOf = (page: Page) => (page.versionOf && page.versionNumber ? `${titleOf(page) ?? page.url}, version ${page.versionNumber}` : titleOf(page))

type Titled = Parameters<typeof titleOf>[0]

const compare = (a = '', b = '') => a.localeCompare(b, 'en')

export const byName = (a: { name: string }, b: { name: string }) => compare(a.name, b.name)

export const byTitle = (a: Titled, b: Titled) => compare(titleOf(a), titleOf(b))

/* A property that things are in the order of, and its direction */
export interface IOrder {
  orderProperty: string
  isDescending: boolean
}

/* As it is written: the name of a property, and asc or desc, such as dateIssued desc. Ascending without either */
export function orderFrom(text: unknown): IOrder | undefined {
  const [, orderProperty, direction] = /^(\S+)(?: +(asc|desc))?$/.exec(String(text).trim()) ?? []
  return orderProperty === undefined ? undefined : { orderProperty, isDescending: direction === 'desc' }
}

const time = (date: ResourceDate | undefined) => date?.getTime() ?? -Infinity

/* Newest first, then those without a date */
export const byDateIssued = (a: Page, b: Page) => time(b.dateIssued) - time(a.dateIssued) || byTitle(a, b)

/* Of two values of a property: dates from the oldest, numbers from the lowest, and texts in alphabetical order, or the
   other way around. Those without one are last either way */
export function inOrder(a: unknown, b: unknown, isDescending = false): number {
  if (a === undefined || b === undefined) return Number(a === undefined) - Number(b === undefined)
  const order = a instanceof Date && b instanceof Date ? a.getTime() - b.getTime() : typeof a === 'number' && typeof b === 'number' ? a - b : compare(String(a), String(b))
  return isDescending ? -order : order
}

/* When a page last changed: when it was updated, or else published */
export const lastChanged = ({ dateModified, dateIssued }: Page) => dateModified ?? dateIssued

export const authorsOf = ({ authors }: { authors: Iterable<Author> }) => [...authors].sort(byName)

/* A tag as a page shows it */
export interface ITagName {
  identifier: string
  name: string
}

/* The tags of a page, in alphabetical order, in its language, unless another page shows them */
export const tagsOf = ({ languageTag, tags }: Pick<Page, 'languageTag' | 'tags'>, language = languageTag): ITagName[] =>
  [...tags].map(({ identifier = '', title }) => ({ identifier, name: textIn(title, language) ?? identifier })).sort(byName)
