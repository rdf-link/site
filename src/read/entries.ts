/* Everything that a site says, as entries: the site itself, and each of its pages, files, authors,
   collections, references and so on, by its address, with the properties that its file gives it,
   and the defaults. A site's entry, or page, takes the place of the default with its name, or
   address. What only follows from them is added after: see derive.ts. */
import path from 'node:path'
import { OwnType, type IObjectExtension } from '../type/own-type.ts'
import { timestamp } from '../utils/date.ts'
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { extensionOf, fileUrl } from '../utils/url.ts'
import { namespaceOf, resolve, type INamespace } from './address.ts'
import { DEFAULTS, MODEL } from './default.ts'
import type { IFolder, IPageFile, Values } from './folder.ts'
import { forPage, forType } from './page-defaults.ts'

/* dev has the pages with a dateIssued in the future too */
export type Mode = 'dev' | 'prod'

export interface IEntry {
  id: string
  /* The file that says it, for errors, and the name that it has there */
  file: string
  name: string
  values: Values
  /* Whether it is the site's own, rather than a default */
  isOwn: boolean
  /* The whole Markdown file of a page that has one */
  text?: string
}

export interface ILeftOut {
  id: string
  url: string
  /* Undefined for a default that the site removes */
  reason?: string | undefined
  /* What Markdown can still name it by */
  names: string[]
}

export interface IEntries {
  namespace: INamespace
  site: IEntry
  /* By the name of the file of data that they are in, or could be */
  data: Record<string, IEntry[]>
  types: OwnType[]
  /* The pages that aren't published. Nothing else has them */
  leftOut: ILeftOut[]
}

export function entriesFrom(files: IFolder, mode: Mode): IEntries {
  const config = { ...DEFAULTS.config, ...files.config }
  const namespace = namespaceOf(config)
  const { pageDefaults, ...values } = config
  const site: IEntry = {
    id: resolve('#website', namespace),
    file: 'config.yml',
    name: '',
    values: { type: 'Site', ...values, namespacePrefix: namespace.prefix, namespaceUri: namespace.uri },
    isOwn: true,
  }

  const data = Object.fromEntries([...new Set([...Object.keys(MODEL), ...Object.keys(files.data)])].map((name) => [name, dataEntries(name, files, namespace)]))
  const types = Object.entries(files.types).map(([file, declaration]) => new OwnType(file, declaration, files.objects[file] as IObjectExtension | undefined))

  const pages = [
    ...files.pages.map((page) => pageFrom(page, true)),
    ...DEFAULTS.pages.map((page) => pageFrom(page, false)),
    ...data.page!.map((page) => ({ ...page, values: { url: page.name, ...page.values } })),
  ]
  /* One of the site's own replaces a default with its address, or that shows its collection. So does
     removing that collection */
  const own = new Set(files.pages.map(urlOf))
  const shown = new Set([...files.pages.map(({ values }) => values.collection), ...Object.keys(files.data.collection ?? {}).filter((name) => files.data.collection![name] === null)])
  const isReplaced = ({ isOwn, text, values }: IEntry) => !isOwn && text !== undefined && (own.has(String(values.url)) || shown.has(values.collection ?? false))
  const published: IEntry[] = []
  /* The defaults that the site removes */
  const leftOut: ILeftOut[] = Object.entries(MODEL).flatMap(([file, { id }]) => Object.entries(files.data[file] ?? {}).filter(([, values]) => values === null)
    .map(([name]) => ({ id: resolve(id + name, namespace), url: name, names: [id + name] })))
  const replaced = pages.filter(isReplaced)
  for (const { values: { url } } of replaced) if (!own.has(String(url))) leftOut.push({ id: resolve(String(url), namespace), url: String(url), names: [String(url)] })
  for (const page of pages.filter((one) => !replaced.includes(one))) {
    const entry = { ...page, id: resolve(String(page.values.url), namespace), values: withDefaults(page, { ...config, types, templates: files.templates }) }
    const reason = reasonToLeaveOut(entry.values, mode)
    if (reason) leftOut.push({ id: entry.id, url: String(entry.values.url), reason, names: [String(entry.values.url)] })
    else published.push(entry)
  }
  return withoutLeftOut({ namespace, site, data: { ...data, page: published }, types, leftOut })
}

const urlOf = ({ file, values: { url } }: IPageFile) => String(url ?? `/${path.basename(file, '.md')}`)

const pageFrom = (page: IPageFile, isOwn: boolean): IEntry =>
  ({ id: '', name: path.basename(page.file, '.md'), file: page.file, text: page.text, isOwn, values: { ...page.values, url: urlOf(page) } })

/* Those of the site, each with the default's properties that it doesn't set, then the other defaults.
   One left empty removes the default */
function dataEntries(file: string, files: IFolder, namespace: INamespace): IEntry[] {
  const defaults = DEFAULTS.data[file] ?? {}
  const own = files.data[file] ?? {}
  const { id: start, type } = MODEL[file] ?? { id: `#${file}-`, type: entriesOf({ ...DEFAULTS.data.collection, ...files.data.collection }[file]).memberType }
  return [...new Set([...Object.keys(own), ...Object.keys(defaults)])].filter((name) => own[name] !== null).map((name) => {
    const values: Values = { type, ...defaults[name], ...own[name] }
    return { id: resolve(String(values.id ?? start + name), namespace), file: `data/${file}.yml`, name, values, isOwn: !Object.hasOwn(defaults, name) }
  })
}

/* A page of the site's own has what it sets first. For a default page, what the site's config.yml says of
   that very page comes before it, as it has no front matter of the site's to be set in */
function withDefaults({ isOwn, text, values }: IEntry, { pageDefaults, templates, title, types }: Values & { templates: Values, types: OwnType[] }): Values {
  const type = values.type ?? 'Article'
  const url = String(values.url)
  const own = types.find(({ name }) => name === type)
  const ofPackage = { ...forType(type, DEFAULTS.config.pageDefaults), ...forPage(url, DEFAULTS.config.pageDefaults) }
  const ofSite = forType(type, pageDefaults)
  const ofPage = forPage(url, pageDefaults)
  const all: Values = {
    ...ofPackage,
    ...(own && Object.hasOwn(templates, own.file) && { template: own.file }),
    ...ofSite,
    ...(isOwn ? { ...ofPage, ...values } : { ...values, ...ofPage }),
    type,
  }
  /* One left empty is that of its type */
  const template = all.template ?? (own && Object.hasOwn(templates, own.file) ? own.file : ofPackage.template)
  return {
    ...all,
    template,
    /* That of the site, for a homepage without one */
    ...(url === '/' && !all.title && { title }),
    /* HTML, for one left empty. Only a page with a Markdown file has that format */
    format: list(all.format ?? 'html').filter((extension) => extension !== 'md' || text !== undefined),
  }
}

function reasonToLeaveOut({ dateIssued, published }: Values, mode: Mode): string | undefined {
  if (published === false) return 'published is false'
  const isLater = typeof dateIssued === 'string' && timestamp(dateIssued) > Date.now()
  return mode === 'prod' && isLater ? `its dateIssued, ${dateIssued}, is in the future` : undefined
}

/* Nothing refers to a page that is left out, or has a reference to it */
function withoutLeftOut(entries: IEntries): IEntries {
  const { data, leftOut, namespace, site, types } = entries
  if (leftOut.length === 0) return entries
  const gone = new Set(leftOut.map(({ id }) => id))
  /* Nor to a place in one */
  const goneReferences = data.reference!.filter(({ values: { target } }) => typeof target === 'string' && gone.has(resolve(target, namespace).replace(/#.*$/, '')))
  for (const { id } of goneReferences) gone.add(id)
  const isGone = (value: unknown): boolean => (typeof value === 'string' ? value !== '' && gone.has(resolve(value, namespace)) : gone.has(resolve(String(entriesOf(value).url ?? '#'), namespace)))
  const referring = new Set([...REFERRING, ...types.flatMap(({ properties }) => properties.filter(({ kind }) => kind === 'Page').map(({ name }) => name))])
  const without = (entry: IEntry): IEntry => ({
    ...entry,
    values: Object.fromEntries(Object.entries(entry.values).map(([key, value]) => {
      if (key === 'collection') return [key, list(value).filter((name) => !gone.has(resolve(`${MODEL.collection!.id}${name}`, namespace)))]
      return [key, referring.has(key) ? list(value).filter((one) => !isGone(one)) : value]
    })),
  })
  return {
    ...entries,
    leftOut: [...leftOut, ...goneReferences.map(({ id, name }) => ({ id, url: '', names: [`link:${name}`] }))],
    site: without(site),
    data: Object.fromEntries(Object.entries(data).map(([name, all]) => [name, all.filter(({ id }) => !gone.has(id)).map(without)])),
  }
}

/* The keys of a site's files whose values can be pages, or references to them */
const REFERRING = new Set(['authorLink', 'breadcrumb', 'changelog', 'citation', 'favicon', 'footerNavigation', 'headerNavigation', 'icon', 'isReplacedBy', 'page', 'priorVersion', 'related', 'stylesheet', 'translation'])

/* Two things can't have the same address, nor can the files of a page and another */
export function checkUnique({ data, namespace }: IEntries): string[] {
  const seen = new Map<string, IEntry>()
  const addressesOf = ({ id, values: { format, url } }: IEntry) => [id, ...(typeof url === 'string' && !extensionOf(url) ? list(format).map((extension) => resolve(fileUrl(url, String(extension)), namespace)) : [])]
  return Object.values(data).flat().flatMap((entry) => addressesOf(entry).flatMap((address) => {
    const other = seen.get(address)
    seen.set(address, entry)
    return other ? [`${entry.file}: ${entry.name} has the address of ${other.name}, in ${other.file}: ${address}`] : []
  }))
}

