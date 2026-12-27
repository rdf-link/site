import type { Collection } from '../shape/collection.ts'
import type { PageSeries } from '../shape/page-series.ts'
import type { OneOrMore } from './i_page.ts'
import type { IWritten } from './i_written.ts'

/* As written in data/collection.yml */
export type ICollectionEntry = IWritten<typeof Collection>

/* As written in data/page-series.yml */
export type ISeriesEntry = IWritten<typeof PageSeries>

export type EntryValue = string | number | boolean

/* What every thing in the site's own data can have */
export interface IDescribed {
  title: string
  description?: string | null
  url?: string | null
}

/* A thing in the site's own data, such as an event, with the properties of its
   type */
export type IEntry = IDescribed & Record<string, OneOrMore<EntryValue> | null | undefined>

/* A collection as a page's Markdown lists it, as in {{ list article limit=5 }} */
export interface IListReference {
  name: string
  /* The most members it shows: all, without it */
  limit?: number | undefined
}
