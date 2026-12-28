/* The formats that any page can have, by the extensions of their files, each with the template that is its
   source in data/format.yml. A page of another format has an address with its extension. */
import { list } from '../utils/list.ts'
import { templateIn } from '../utils/source.ts'
import type { Values } from './folder.ts'

export const pageFormats = (formats: Values[]): ReadonlyMap<string, string> => new Map(formats.flatMap(({ extension, source }) => {
  const template = templateIn(String(source))
  return template ? [[String(list(extension)[0]), template]] : []
}))
