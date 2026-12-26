import type { IPage, OneOrMore } from './i_page.ts'
import type { IType } from './i_type.ts'

/* The full address of a class, such as https://schema.org/Event */
export type ClassAddress = `http://${string}` | `https://${string}`

/* What the members of a collection are, when no type declares it: pages, by
   their type, data that every site has, or data of the site's own, by its class */
export type MemberType = 'Article' | 'Author' | 'CollectionPage' | 'Link' | 'Page' | 'PageSeries' | ClassAddress

/* A set of things of one class, with its name as its id. It is not a page: a
   page of type CollectionPage shows it */
export interface ICollection {
  id: string
  /* That of the page that shows it, if there is one */
  url: string | undefined
  title: string
  description?: string | null | undefined
  /* A MemberType, or the name of a declared type, in data or in the site's type folder */
  memberType: string
  /* That type, if it is one of the site's own data */
  type?: IType
  /* Those of the site's own data, from the file with the collection's name */
  entries?: IEntry[]
}

/* As written in data/collection.yml */
export type ICollectionEntry = Pick<ICollection, 'title' | 'description' | 'memberType'>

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

/* A collection of pages of any type, picked and put in order by hand, with the
   name of its entry in data/page-series.yml as its id */
export interface ISeries extends Omit<ICollection, 'memberType' | 'type' | 'entries'> {
  pages: IPage[]
}

/* A collection as a page's Markdown lists it, as in {{ list article limit=5 }} */
export interface IListReference {
  name: string
  /* The most members it shows: all, without it */
  limit?: number | undefined
}
