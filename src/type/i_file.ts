import type { OneOrMore } from './i_page.ts'

/* A format of files: its media type, such as text/turtle, and what their names end
   with, without the dot, such as ttl */
export interface IFormat {
  mediaType: string
  extension: OneOrMore<string>
}

/* A file at a fixed address, in one format, as its extension says */
export interface IFile {
  /* Such as /img/photo.jpg */
  url: string
  /* Undefined for an extension that config/format.yml doesn't have, or without one,
     such as for CNAME */
  format: IFormat | undefined
}
