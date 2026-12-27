/* The types that every site has, each declared in a file here, in the same way as a
   site declares its own in its type folder: the site itself, in Site, what any
   page has, in Page, the types of page that this is enough for, with what they
   declare, those of data, and the declarations themselves, in NodeShape and
   PropertyShape, which give the keys used here their addresses in SHACL. These have only the properties they declare, while a
   site's own also have a title, description and url. They can also use the keys of
   IDefaultPropertyEntry. Article and CollectionPage are in the templates. */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import type { IDefaultTypeEntry } from '../type/mod.ts'

export { LISTED_CLASSES, RANGES } from './ontology.ts'

/* The name of the type that a file declares: MusicEvent for music-event */
export const typeName = (file: string) =>
  file.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('')

const files = readdirSync(import.meta.dirname).filter((file) => file.endsWith('.yml')).sort()

/* By name, such as PageSeries */
export const DEFAULT_TYPES: Record<string, IDefaultTypeEntry> = Object.fromEntries(files.map((file) =>
  [typeName(path.basename(file, '.yml')), parse(readFileSync(path.join(import.meta.dirname, file), 'utf8'))]))

/* The formats that a page can have, by extension. HTML is first, and every page has it */
export const PAGE_FORMATS = DEFAULT_TYPES.Page?.property?.format?.in ?? []
