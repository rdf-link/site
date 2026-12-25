import type { OneOrMore } from './i_page.ts'

/* A link to a page, on this site or another, or to a place in the current page */
export interface ILink {
  title: string
  url: string
  /* The address of an svg, with the id of its root, such as /icon/rss.svg#root */
  icon?: string | null | undefined
  tag?: OneOrMore<string> | null | undefined
  /* When the link was added */
  dateReferenced?: string | null | undefined
}

/* As written in data/link.yml, or as a default: a page has its own title */
export type ILinkEntry = Omit<ILink, 'title'> & { title?: string | null | undefined }
