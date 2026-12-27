/* Reads the files of a site's folder, as they are written, and looks nothing up in them. */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { SiteError } from '../utils/error.ts'
import type { ISiteFiles } from './data.ts'

/* The files of data that this package has a use for. Any other has the members of
   the collection with its name */
const DATA = ['author', 'collection', 'link', 'page-series']

export async function readSite(source: string): Promise<ISiteFiles> {
  const readData = async (name: string) => parseYaml(`data/${name}.yml`, await readFile(path.join(source, 'data', `${name}.yml`), 'utf8'))
  const [config, dataFiles, pageFiles, types, templates, objects, assets] = await Promise.all([
    readConfig(source),
    readFolder(path.join(source, 'data')),
    readdir(path.join(source, 'page')),
    readTypes(source),
    readModules(source, 'template'),
    readModules(source, 'object'),
    readAssets(source),
  ])
  /* A site can do without any of them */
  const names = dataFiles.filter((file) => file.endsWith('.yml')).map((file) => path.basename(file, '.yml'))
  const data = Object.fromEntries(await Promise.all(names.map(async (name): Promise<[string, unknown]> => [name, await readData(name)])))
  const pages = await Promise.all(pageFiles.filter((name) => name.endsWith('.md')).sort().map(async (name) => {
    const { data: frontMatter, body, text } = await readMarkdown(source, `page/${name}`)
    return { file: `page/${name}`, url: (frontMatter as { url?: unknown }).url ?? `/${path.basename(name, '.md')}`, data: frontMatter, body, text }
  }))

  return {
    config,
    author: data.author ?? {},
    collection: data.collection ?? {},
    link: data.link ?? {},
    series: data['page-series'] ?? {},
    own: Object.fromEntries(Object.entries(data).filter(([name]) => !DATA.includes(name))),
    types,
    templates,
    objects,
    assets,
    pages,
  }
}

async function readConfig(source: string): Promise<unknown> {
  const text = await readFile(path.join(source, 'config.yml'), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') throw new SiteError('config.yml is missing: it needs at least the url of the site', { cause: error })
    throw error
  })
  return parseYaml('config.yml', text)
}

/* The names of what is in a folder that a site can do without */
const readFolder = async (folder: string): Promise<string[]> => (await readdir(folder).catch((error) => {
  if (error.code === 'ENOENT') return []
  throw error
})).sort()

/* The addresses of the site's own files, in its asset folder, which are published as
   they are */
async function readAssets(source: string): Promise<string[]> {
  const folder = path.join(source, 'asset')
  const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  return entries.filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
    .map((entry) => encodeURI(`/${path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')}`)).sort()
}

/* The site's own types, by file, without its extension */
async function readTypes(source: string): Promise<Record<string, unknown>> {
  const files = (await readFolder(path.join(source, 'type'))).filter((name) => name.endsWith('.yml'))
  return Object.fromEntries(await Promise.all(files.map(async (file): Promise<[string, unknown]> =>
    [path.basename(file, '.yml'), parseYaml(`type/${file}`, await readFile(path.join(source, 'type', file), 'utf8'))])))
}

/* What each of the site's templates, or objects, exports by default, by file. Any in a folder of
   theirs are for them to import */
async function readModules(source: string, name: string): Promise<Record<string, unknown>> {
  const folder = path.join(source, name)
  const files = (await readFolder(folder)).filter((file) => /(?<!\.d)\.[jt]s$/.test(file))
  return Object.fromEntries(await Promise.all(files.map(async (file): Promise<[string, unknown]> => {
    try {
      return [file, (await import(pathToFileURL(path.resolve(folder, file)).href)).default]
    } catch (error) {
      throw new SiteError(`${name}/${file}: ${error instanceof Error ? error.message : error}`, { cause: error })
    }
  })))
}

/* A Markdown file's front matter, as data, the Markdown that follows, and the whole text */
async function readMarkdown(source: string, file: string): Promise<{ data: unknown, body: string, text: string }> {
  const text = await readFile(path.join(source, file), 'utf8')
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!match?.[1]) throw new SiteError(`${file} has no front matter`)
  return { data: parseYaml(file, match[1]), body: text.slice(match[0].length), text }
}

/* Not checked yet to be what it should: see check.ts */
function parseYaml(file: string, text: string): unknown {
  try {
    return parse(text) ?? {}
  } catch (error) {
    throw new SiteError(`${file}: ${error instanceof Error ? error.message : error}`, { cause: error })
  }
}
