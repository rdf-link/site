/* The order that things show in, as RDF has none, but for its lists. */
import type { Author, Page, PageDate } from '@rdf-link/object/page'
import { textIn } from './language.ts'

/* A text in the language of the thing it is of, or else the first */
export const titleOf = ({ title, languageTag }: { title: Map<string, string>, languageTag?: string | undefined }) => textIn(title, languageTag)

type Titled = Parameters<typeof titleOf>[0]

const compare = (a = '', b = '') => a.localeCompare(b, 'en')

export const byName = (a: { name: string }, b: { name: string }) => compare(a.name, b.name)

export const byTitle = (a: Titled, b: Titled) => compare(titleOf(a), titleOf(b))

const time = (date: PageDate | undefined) => date?.getTime() ?? -Infinity

/* Newest first, then those without a date */
export const byDateIssued = (a: Page, b: Page) => time(b.dateIssued) - time(a.dateIssued) || byTitle(a, b)

export const byDateReferenced = (a: Page, b: Page) => time(b.dateReferenced) - time(a.dateReferenced) || byTitle(a, b)

/* When a page last changed: when it was updated, or else published */
export const lastChanged = ({ dateModified, dateIssued }: Page) => dateModified ?? dateIssued

export const authorsOf = ({ authors }: { authors: Iterable<Author> }) => [...authors].sort(byName)

/* The tags of a page, in alphabetical order */
export const tagsOf = ({ tags }: Pick<Page, 'tags'>) => [...tags].map(({ string }) => string).sort(compare)
