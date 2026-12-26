/* Which items of a list one of its pages has. Also used in the browser, by
   component/page-list.ts, so it depends on nothing. */
export interface IPagination {
  /* From 1 */
  page: number
  pageCount: number
  /* The index of its first item, and of the one after its last */
  start: number
  end: number
}

/* The page asked for, as written in an address: the first when it isn't a
   number, and the nearest when there is no such page. Without a page size, one
   page has everything */
export function paginate(itemCount: number, pageSize: number | null | undefined, wanted?: string | null): IPagination {
  if (!pageSize || pageSize < 1) return { page: 1, pageCount: 1, start: 0, end: itemCount }
  const pageCount = Math.max(1, Math.ceil(itemCount / pageSize))
  const number = /^\d+$/.test(wanted ?? '') ? Number(wanted) : 1
  const page = Math.min(Math.max(number, 1), pageCount)
  const start = (page - 1) * pageSize
  return { page, pageCount, start, end: Math.min(start + pageSize, itemCount) }
}
