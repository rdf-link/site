/* What templates pass to the web components as JSON, in their attributes. Kept
   free of imports, as components run in browsers and templates in Node.js */

/* A section of a page: the id and title of its heading, and its subsections */
export interface ISection {
  id: string
  title: string
  children: ISection[]
}

/* A page that readers can bookmark */
export interface IBookmarkPage {
  url: string
  name: string
  type: string
  /* When it was published */
  date?: string | null | undefined
}
