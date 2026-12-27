/* Dates, kept as the text they are written as, such as 2026-12-21 or
   2026-12-21T16:30:00Z, so that one without a time stays without one. */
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

/* With seconds, if it has a time, which RDF needs. One left empty is undefined */
export const withSeconds = (date: string | null | undefined) => date?.replace(/T(\d{2}:\d{2})(?!:)/, 'T$1:00') || undefined

/* As a number, to compare dates with and without times */
export const timestamp = (date: string) => Date.parse(withTime(date))

/* A time needs its offset, such as Z, and the day has to exist */
export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-](0\d|1[0-3]):[0-5]\d|[+-]14:00))?$/.test(value)) return false
  const day = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return !Number.isNaN(timestamp(value)) && !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value.slice(0, 10)
}
