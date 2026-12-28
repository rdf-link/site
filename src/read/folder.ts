/* Reads the folder of a site as it is written, from its site.yml, which links to every other file but
   those of the asset and template folders. */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { SiteError } from '../utils/error.ts'
import { splitFrontMatter } from '../utils/front-matter.ts'
import { list } from '../utils/list.ts'
import { entriesOf, isObject } from '../utils/object.ts'

/* The properties of one thing, by their keys */
export type Values = Record<string, unknown>

/* Something that a source has, as it is written */
export interface IWritten {
  /* The type that the file is a source of */
  type: string
  file: string
  /* Its key in a file of data, or that of its file, without its extension */
  name: string
  /* Null for one left empty, which removes that of the base */
  values: Values | null
  /* The whole file of a Markdown page */
  text?: string
}

/* What site.yml says of a type, by its key, with what each file that it links to has */
export interface ITypeLinks {
  model?: { file: string, values: Values }
  object?: unknown
  template?: string
  list?: string
  hasSource: boolean
}

export interface IFolder {
  /* Where it is */
  path: string
  /* The site that it is based on, as it is written */
  base: unknown
  /* What site.yml says of the site itself, with its pageDefaults */
  site: Values
  types: Record<string, ITypeLinks>
  written: IWritten[]
  /* What each file of the template folder exports by default, by its name */
  templates: Values
  /* The files of the asset folder, such as asset/img/logo.png */
  assets: string[]
  problems: string[]
}

const TYPE_KEYS = ['model', 'source', 'template', 'list', 'object']

/* The folders whose every file site.yml has to link to */
const LINKED = ['data', 'model', 'object', 'page']

export async function readFolder(folder: string): Promise<IFolder> {
  const { base, type, ...site } = asObject('site.yml', await readYaml(folder, 'site.yml', 'a site needs one, with at least its base and its url'))
  const linked: string[] = []
  const link = (file: string) => { linked.push(file); return file }
  const problems: string[] = []

  const readType = async (name: string, item: unknown): Promise<[string, ITypeLinks, IWritten[]]> => {
    const place = `site.yml: type: ${name}`
    const { list: listed, model, object, source, template, ...others } = asObject(place, item ?? {})
    for (const key of Object.keys(others)) problems.push(`${place}: ${key} is not one of ${TYPE_KEYS.join(', ')}`)
    const written = await Promise.all(list(source).map((from) => readSource(folder, name, link(String(from)), place)))
    for (const { file } of written.flat()) link(file)
    return [name, {
      ...(model ? { model: { file: String(model), values: asObject(String(model), await readYaml(folder, link(String(model)), `${place} links to it`)) } } : {}),
      ...(object ? { object: await readModule(folder, link(String(object)), `${place} links to it`) } : {}),
      ...(template ? { template: String(template) } : {}),
      ...(listed ? { list: String(listed) } : {}),
      hasSource: list(source).length > 0,
    }, written.flat()]
  }

  const types = await Promise.all(Object.entries(asObject('site.yml: type', type ?? {})).map(([name, item]) => readType(name, item)))
  const [templates, assets, others] = await Promise.all([readTemplates(folder), listFiles(folder, 'asset', true), Promise.all(LINKED.map((name) => listFiles(folder, name)))])
  problems.push(...others.flat().filter((file) => !linked.includes(file) && !file.endsWith('.d.ts') && !file.endsWith('.map')).map((file) => `${file}: site.yml doesn't link to it, as the model, source or object of a type`))
  return {
    path: folder,
    base,
    site,
    types: Object.fromEntries(types.map(([name, links]) => [name, links])),
    written: types.flatMap(([, , written]) => written),
    templates,
    assets,
    problems,
  }
}

/* A file of data, or a folder of Markdown pages */
async function readSource(folder: string, type: string, source: string, place: string): Promise<IWritten[]> {
  if (source.endsWith('.yml')) {
    const entries = asObject(source, await readYaml(folder, source, `${place} links to it`))
    return Object.entries(entries).map(([name, entry]) => ({ type, file: source, name, values: entry === null ? null : asObject(`${source}: ${name}`, entry) }))
  }
  if (!await listNames(folder, source)) throw new SiteError(`${source} is missing: ${place} links to it`)
  const files = (await listFiles(folder, source)).filter((file) => file.endsWith('.md'))
  return Promise.all(files.map(async (file) => {
    const text = await readFile(path.join(folder, file), 'utf8')
    const { frontMatter } = splitFrontMatter(text)
    if (!frontMatter) throw new SiteError(`${file} has no front matter`)
    return { type, file, name: path.basename(file, '.md'), values: asObject(file, parseYaml(file, frontMatter)), text }
  }))
}

const isMissing = (error: any) => { if (error.code === 'ENOENT') return undefined; throw error }

const listNames = (folder: string, name: string, recursive = false) => readdir(path.join(folder, name), { recursive, withFileTypes: true }).catch(isMissing)

/* None in a folder that a site does without */
async function listFiles(folder: string, name: string, recursive = false): Promise<string[]> {
  return (await listNames(folder, name, recursive) ?? []).filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')).sort()
}

/* Any in a folder of theirs are for them to import */
async function readTemplates(folder: string): Promise<Values> {
  const files = (await listFiles(folder, 'template')).filter((file) => /(?<!\.d)\.[jt]s$/.test(file))
  return Object.fromEntries(await Promise.all(files.map(async (file): Promise<[string, unknown]> => [path.parse(file).name, await readModule(folder, file)])))
}

async function readModule(folder: string, file: string, reason = 'it is not there'): Promise<unknown> {
  const { default: exported } = await import(pathToFileURL(path.resolve(folder, file)).href).catch((error) => {
    throw new SiteError(`${file}: ${error.code === 'ERR_MODULE_NOT_FOUND' ? `${error.message}. ${reason}` : error.message}`, { cause: error })
  })
  if (typeof exported !== 'function') throw new SiteError(`${file} must export a function by default`)
  return exported
}

async function readYaml(folder: string, file: string, reason: string): Promise<unknown> {
  const text = await readFile(path.join(folder, file), 'utf8').catch(isMissing)
  if (text === undefined) throw new SiteError(`${file} is missing: ${reason}`)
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
