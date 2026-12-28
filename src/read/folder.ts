/* Reads the folder of a site, or the defaults of this package, which are laid out in the same way,
   as it is written. */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { SiteError } from '../utils/error.ts'
import { splitFrontMatter } from '../utils/front-matter.ts'
import { entriesOf, isObject } from '../utils/object.ts'

/* The properties of one thing, by their keys */
export type Values = Record<string, unknown>

export interface IPageFile {
  /* Such as page/one.md */
  file: string
  values: Values
  /* The whole file */
  text: string
}

export interface IFolder {
  config: Values
  /* The entries of each file of data, by its name, then by theirs. One left empty is null */
  data: Record<string, Record<string, Values | null>>
  pages: IPageFile[]
  /* What each file declares, by its name, without its extension */
  types: Values
  /* What each file exports by default, by its name */
  templates: Values
  objects: Values
  /* The files of the asset folder, by their paths in the site's, such as asset/img/logo.png */
  assets: string[]
}

export async function readFolder(folder: string): Promise<IFolder> {
  /* First, as a folder without one is not that of a site, whatever else it lacks */
  const config = asObject('config.yml', await readYaml(folder, 'config.yml'))
  const [data, types, pages, templates, objects, assets] = await Promise.all([
    readData(folder),
    readAll(folder, 'type', '.yml', (file) => readYaml(folder, file)),
    readAll(folder, 'page', '.md', (file) => readPage(folder, file)),
    readModules(folder, 'template'),
    readModules(folder, 'object'),
    listFiles(folder, 'asset', true),
  ])
  return { config, data, pages: Object.values(pages), types, templates, objects, assets }
}

/* The names of what is in a folder that a site can do without */
async function listFiles(folder: string, name: string, recursive = false): Promise<string[]> {
  const entries = await readdir(path.join(folder, name), { recursive, withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  return entries.filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')).sort()
}

/* What each file of a folder with the extension has, by its name without it */
async function readAll<Content>(folder: string, name: string, extension: string, read: (file: string) => Promise<Content>): Promise<Record<string, Content>> {
  const files = (await listFiles(folder, name)).filter((file) => file.endsWith(extension))
  return Object.fromEntries(await Promise.all(files.map(async (file): Promise<[string, Content]> => [path.basename(file, extension), await read(file)])))
}

async function readData(folder: string): Promise<IFolder['data']> {
  return readAll(folder, 'data', '.yml', async (file) => {
    const entries = asObject(file, await readYaml(folder, file))
    for (const [name, entry] of Object.entries(entries)) if (entry !== null) asObject(`${file}: ${name}`, entry)
    return entries as Record<string, Values | null>
  })
}

async function readPage(folder: string, file: string): Promise<IPageFile> {
  const text = await readFile(path.join(folder, file), 'utf8')
  const { frontMatter } = splitFrontMatter(text)
  if (!frontMatter) throw new SiteError(`${file} has no front matter`)
  return { file, values: asObject(file, parseYaml(file, frontMatter)), text }
}

/* Any in a folder of theirs are for them to import */
async function readModules(folder: string, name: string): Promise<Values> {
  const files = (await listFiles(folder, name)).filter((file) => /(?<!\.d)\.[jt]s$/.test(file))
  return Object.fromEntries(await Promise.all(files.map(async (file): Promise<[string, unknown]> => {
    const { default: exported } = await import(pathToFileURL(path.resolve(folder, file)).href).catch((error) => {
      throw new SiteError(`${file}: ${error.message}`, { cause: error })
    })
    if (typeof exported !== 'function') throw new SiteError(`${file} must export a function by default`)
    return [path.parse(file).name, exported]
  })))
}

export async function readYaml(folder: string, file: string): Promise<unknown> {
  const text = await readFile(path.join(folder, file), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') throw new SiteError(`${file} is missing: a site needs one, with at least its url`, { cause: error })
    throw error
  })
  return parseYaml(file, text)
}

function parseYaml(file: string, text: string): unknown {
  try {
    return parse(text) ?? {}
  } catch (error) {
    throw new SiteError(`${file}: ${error instanceof Error ? error.message : error}`, { cause: error })
  }
}

function asObject(name: string, value: unknown): Values {
  if (!isObject(value)) throw new SiteError(`${name} must have properties, by name`)
  return entriesOf(value)
}
