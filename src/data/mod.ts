/* The types that every site has, each declared in a file here, in the same way as a
   site declares its own in its type folder: those of its data, and the types of
   page that Page is enough for, with what they declare. Those of data have only
   the properties they declare, while a site's own also have a title, description
   and url. Article, CollectionPage and Page are in the templates. */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import type { ITypeEntry } from '../type/mod.ts'

/* The name of the type that a file declares: MusicEvent for music-event */
export const typeName = (file: string) =>
  file.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('')

const files = readdirSync(import.meta.dirname).filter((file) => file.endsWith('.yml')).sort()

/* By name, such as PageSeries */
export const DEFAULT_TYPES: Record<string, ITypeEntry> = Object.fromEntries(files.map((file) =>
  [typeName(path.basename(file, '.yml')), parse(readFileSync(path.join(import.meta.dirname, file), 'utf8'))]))
