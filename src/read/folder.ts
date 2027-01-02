/* Reads the folder of a site as it is written, from its site.yml, which links to every other file but
   those of the asset, query and template folders. */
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
  objectFile?: string
  template?: string
  list?: string
  stylesheet?: string[]
  script?: string[]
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
  /* The text of each file of the query folder, such as query/event.rq */
  queries: Record<string, string>
  problems: string[]
}

/* Undefined for what can't be read, which is then one of the problems */
type Attempt = <Value>(reading: Promise<Value>) => Promise<Value | undefined>

const TYPE_KEYS = ['model', 'source', 'template', 'list', 'stylesheet', 'script', 'object']

/* The folders whose every file site.yml has to link to */
const LINKED = ['data', 'model', 'object', 'page']

export async function readFolder(folder: string): Promise<IFolder> {
  const problems: string[] = []
  /* What is wrong with a file is reported with what is wrong with the others */
  const attempt = <Value>(reading: Promise<Value>): Promise<Value | undefined> => reading.catch((error) => {
    if (!(error instanceof SiteError)) throw error
    problems.push(error.message)
    return undefined
  })

  const { base, type, ...site } = await readObject(folder, 'site.yml', 'a site needs one, with at least its base and its url')
  const linked: string[] = []
  const link = (file: string) => { linked.push(file); return file }

  const readType = async (name: string, item: unknown): Promise<[string, ITypeLinks, IWritten[]]> => {
    const place = `site.yml: type: ${name}`
    const { list: listed, model, object, script, source, stylesheet, template, ...others } = asObject(place, item ?? {})
    for (const key of Object.keys(others)) problems.push(`${place}: ${key} is not one of ${TYPE_KEYS.join(', ')}`)
    const written = (await Promise.all(list(source).map((from) => attempt(readSource(folder, name, link(String(from)), { attempt, link, place }))))).flatMap((found) => found ?? [])
    const declared = model ? await attempt(readObject(folder, link(String(model)), `${place} links to it`)) : undefined
    const extension = object ? await attempt(readModule(folder, link(String(object)), `${place} links to it`)) : undefined
    return [name, {
      /* One that can't be read is a problem already, rather than missing */
      ...(model ? { model: { file: String(model), values: declared ?? {} } } : {}),
      ...(extension ? { object: extension, objectFile: path.resolve(folder, String(object)) } : {}),
      ...(template ? { template: String(template) } : {}),
      ...(listed ? { list: String(listed) } : {}),
      ...(stylesheet ? { stylesheet: list(stylesheet).map(String) } : {}),
      ...(script ? { script: list(script).map(String) } : {}),
      hasSource: list(source).length > 0,
    }, written]
  }

  const types = await Promise.all(Object.entries(asObject('site.yml: type', type ?? {})).map(([name, item]) => readType(name, item)))
  const [templates, assets, queries, others] = await Promise.all([readTemplates(folder, attempt), listFiles(folder, 'asset', true), listFiles(folder, 'query'), Promise.all(LINKED.map((name) => listFiles(folder, name)))])
  problems.push(...others.flat().filter((file) => !linked.includes(file) && !file.endsWith('.d.ts') && !file.endsWith('.map')).map((file) => `${file}: site.yml doesn't link to it, as the model, source or object of a type`))
  return {
    path: folder,
    base,
    site,
    types: Object.fromEntries(types.map(([name, links]) => [name, links])),
    written: types.flatMap(([, , written]) => written),
    templates,
    assets,
    queries: Object.fromEntries(await Promise.all(queries.map(async (file) => [file, await readFile(path.join(folder, file), 'utf8')]))),
    problems,
  }
}

/* A file of data, or a folder of Markdown pages, but for what of it can't be read */
async function readSource(folder: string, type: string, source: string, { attempt, link, place }: { attempt: Attempt, link: (file: string) => string, place: string }): Promise<IWritten[]> {
  if (source.endsWith('.yml')) {
    const entries = await readObject(folder, source, `${place} links to it`)
    const read = async (name: string, entry: unknown): Promise<IWritten> => ({ type, file: source, name, values: entry === null ? null : asObject(`${source}: ${name}`, entry) })
    return (await Promise.all(Object.entries(entries).map(([name, entry]) => attempt(read(name, entry))))).filter((one) => one !== undefined)
  }
  if (!await listNames(folder, source)) throw new SiteError(`${source} is missing: ${place} links to it`)
  const files = (await listFiles(folder, source)).filter((file) => file.endsWith('.md'))
  const read = async (file: string): Promise<IWritten> => {
    const text = await readFile(path.join(folder, file), 'utf8')
    const { frontMatter } = splitFrontMatter(text)
    if (!frontMatter) throw new SiteError(`${file} has no front matter`)
    return { type, file, name: path.basename(file, '.md'), values: asObject(file, parseYaml(file, frontMatter)), text }
  }
  return (await Promise.all(files.map((file) => attempt(read(link(file)))))).filter((one) => one !== undefined)
}

const isMissing = (error: any) => { if (error.code === 'ENOENT') return undefined; throw error }

const listNames = (folder: string, name: string, recursive = false) => readdir(path.join(folder, name), { recursive, withFileTypes: true }).catch(isMissing)

/* None in a folder that a site does without */
async function listFiles(folder: string, name: string, recursive = false): Promise<string[]> {
  return (await listNames(folder, name, recursive) ?? []).filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')).sort()
}

/* Any in a folder of theirs are for them to import */
async function readTemplates(folder: string, attempt: Attempt): Promise<Values> {
  const files = (await listFiles(folder, 'template')).filter((file) => /(?<!\.d)\.[jt]s$/.test(file))
  const read = await Promise.all(files.map(async (file): Promise<[string, unknown]> => [path.parse(file).name, await attempt(readModule(folder, file))]))
  return Object.fromEntries(read.filter(([, exported]) => exported))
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

const readObject = async (folder: string, file: string, reason: string): Promise<Values> => asObject(file, await readYaml(folder, file, reason))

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
