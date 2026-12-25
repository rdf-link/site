/* The files of a site, as read. Entries are by name, and pages by file */
export interface ISiteFiles {
  config: unknown
  author: unknown
  collection: unknown
  externalPage: unknown
  internalPage: unknown
  series: unknown
  pages: { file: string, url: unknown, data: unknown }[]
}
