/* What this package has for every site, in its default folder: the folder of a site itself, the
   context that gives the keys of its files their terms, and what the entries of each file of
   data are. */
import path from 'node:path'
import { readFolder, readYaml, type Values } from './folder.ts'

/* Where the sources of this package's assets are */
export const PACKAGE = path.join(import.meta.dirname, '..')

const FOLDER = path.join(PACKAGE, 'default')

export const DEFAULTS = await readFolder(FOLDER)

export const CONTEXT = await readYaml(FOLDER, 'context.yml') as Values

/* By the name of the file: the type of its entries, and what their names follow in their addresses */
export const MODEL = await readYaml(FOLDER, 'model.yml') as Record<string, { type: string, id: string }>
