/* A site in a temporary folder, removed after the test: a few pages by
   default, with any files given, by path, added or replaced. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { TestContext } from 'node:test'
import { parse, stringify } from 'yaml'
import { loadSite, type ILoadedSite, type Mode } from '../src/mod.ts'

const FILES: Record<string, string> = {
  'site.yml': `title: Test site
description: A site for tests.
url: https://example.org
author: ada
themeColor: "#000"
pageDefaults:
  language: en-GB
  status: Draft
  inFeed: false
  override:
    targetClass: Article
    inFeed: true
    outlineMinLevel: 2
`,
  'data/author.yml': 'ada:\n  authorName: Ada\n',
  'data/reference.yml': 'example:\n  title: Example\n  target: https://example.com/\n',
  'data/page-series.yml': '',
  'page/one.md': '---\ntype: Article\ntitle: One\ndateIssued: 2026-01-01\n---\n\nFirst.\n',
  'page/two.md': '---\ntype: Article\ntitle: Two\ndateIssued: 2026-01-02T10:00:00Z\n---\n\nSecond.\n',
  'page/help.md': '---\ntype: Documentation\ntitle: Help\n---\n\nHelp.\n',
}

/* The files that tests refer to, all of them empty. Every one is published at its address */
const ASSETS = ['a.css', 'a.ico', 'a.png', 'a.svg', 'b.png', 'later.svg', 'one.svg', 'own.css', 'css/a.css', 'js/a.js',
  'img/gig.jpg', 'img/home.png', 'img/lost.png', 'img/one.jpg', 'img/site.png']

export const siteWith = async (test: TestContext, files?: Record<string, string>, mode?: Mode): Promise<ILoadedSite> => loadSite(await folderWith(test, files), mode)

/* The types that the files of data of the base are of. Any other has the name of its type, as a model has */
const TYPES: Record<string, string> = { asset: 'File' }

const typeOf = (file: string) => TYPES[file] ?? file.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('')

/* As it is given, with a base, and a link to each of the other files, unless it has its own */
function linked(site: string, files: string[]): string {
  const { base = '@rdf-link/site', type, ...settings } = parse(site) ?? {}
  const types: Record<string, object> = { Article: { source: 'page' } }
  for (const file of files) {
    const [, folder = '', name = ''] = /^(data|model|object)\/([^/]+)\.[a-z]+$/.exec(file) ?? []
    const template = folder === 'model' && files.some((other) => other.startsWith(`template/${name}.`)) && { template: name }
    if (folder) types[typeOf(name)] = { ...types[typeOf(name)], [folder === 'data' ? 'source' : folder]: file, ...template }
  }
  return stringify({ base, ...settings, type: type ?? types })
}

export async function folderWith(test: TestContext, files: Record<string, string> = {}): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), 'site-'))
  test.after(() => rm(folder, { recursive: true }))
  const all = { ...FILES, ...Object.fromEntries(ASSETS.map((name) => [`asset/${name}`, ''])), ...files }
  const assets = Object.keys(all).filter((name) => name.startsWith('asset/')).map((source) => `${JSON.stringify(encodeURI(source.replace('asset', '')))}: { source: ${JSON.stringify(source)} }\n`)
  const written: Record<string, string> = { ...all, 'data/asset.yml': assets.join('') + (files['data/asset.yml'] ?? '') }
  for (const [name, content] of Object.entries({ ...written, 'site.yml': linked(written['site.yml']!, Object.keys(written)) })) {
    const file = path.join(folder, name)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, content)
  }
  return folder
}
