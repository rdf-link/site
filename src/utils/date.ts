/* Dates, kept as the text they are written as, such as 2026-12-21 or
   2026-12-21T16:30:00Z, so that one without a time stays without one. */
import type { IFrontMatter } from '../type/mod.ts'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December']

/* The day alone, as written: 21 December 2026 */
export function formatDay(date: string): string {
  const [year, month, day] = date.slice(0, 10).split('-')
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`
}

/* With its time, if it has one, in its own offset rather than the reader's:
   19 December 2026, 10:00 +00:00 */
export function formatDate(date: string): string {
  const [, time, offset = ''] = /T(\d{2}:\d{2})[^Z+-]*(.*)/.exec(date) ?? []
  return time ? `${formatDay(date)}, ${time} ${offset === 'Z' ? '+00:00' : offset}`.trimEnd() : formatDay(date)
}

/* With a time, for formats that need one: midnight UTC when it has none */
export const withTime = (date: string) => (date.length === 10 ? `${date}T00:00:00Z` : date)

/* As a number, to compare dates with and without times */
export const timestamp = (date: string) => Date.parse(withTime(date))

/* When a page last changed: when it was updated, or else published */
export const lastChanged = ({ dateModified, dateIssued }: Pick<IFrontMatter, 'dateModified' | 'dateIssued'>) => dateModified ?? dateIssued

/* Sorts pages newest first, then those without a date */
export const byDateIssued = (a: Pick<IFrontMatter, 'dateIssued'>, b: Pick<IFrontMatter, 'dateIssued'>) =>
  (b.dateIssued ? timestamp(b.dateIssued) : -Infinity) - (a.dateIssued ? timestamp(a.dateIssued) : -Infinity) || 0
