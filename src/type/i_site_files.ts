/* The files of a site, as read. Entries are by name, and pages by file */
export interface ISiteFiles {
  config: unknown
  author: unknown
  collection: unknown
  link: unknown
  series: unknown
  /* The site's own data files, by file */
  own: Record<string, unknown>
  /* The site's own types, by file, without its extension */
  types: Record<string, unknown>
  /* What the site's templates export by default, by file */
  templates: Record<string, unknown>
  /* What its files of the object folder export by default, by file */
  objects: Record<string, unknown>
  /* The addresses of those of the asset folder, such as /img/photo.jpg */
  assets: string[]
  pages: { file: string, url: unknown, data: unknown, body: string, text: string }[]
}
