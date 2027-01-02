/* Everything that a site says, as entries: the site itself, and each of its pages, files, authors,
   collections, references and so on, by its address, with the properties that its files give it,
   those of the base included, and its defaults. What only follows from them is added after: see
   derive.ts. */
import type { Type, Types } from '../model/mod.ts'
import { isDate, timestamp } from '../utils/date.ts'
import { list } from '../utils/list.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { extensionOf, fileUrl, pageUrl, versionUrl } from '../utils/url.ts'
import { fileName } from '../utils/words.ts'
import type { IFolder, IWritten, Values } from './folder.ts'
import { settingsOf } from './layers.ts'
import { Names, namespaceOf } from './names.ts'
import { withChangelogs } from './changelog.ts'
import { withDefaults } from './page-defaults.ts'
import { placeOf } from './place.ts'
import { withQueryScript } from './query.ts'
import { withTags } from './tags.ts'
import { withVersionOf } from './versions.ts'

/* dev has the pages that are only published at other times too */
export type Mode = 'dev' | 'prod'

export interface IEntry {
  id: string
  type: Type
  /* The file that says it, for errors, and the name that it has there: its address, for a page */
  file: string
  name: string
  values: Values
  /* What its file says, without that of the base, or defaults */
  written: Values
  /* Of the layers of the site, the first that has it: 0 is the base of every site */
  level: number
  /* The whole Markdown file of a page that has one */
  text?: string | undefined
}

export interface ILeftOut {
  id: string
  url: string
  /* Undefined for something of the base that the site removes */
  reason?: string | undefined
  /* What Markdown can still name it by */
  names: string[]
}

export interface IEntries {
  types: Types
  names: Names
  site: IEntry
  /* All but the site */
  entries: IEntry[]
  /* What isn't published. Nothing else has it */
  leftOut: ILeftOut[]
}

export function entriesFrom(layers: IFolder[], types: Types, mode: Mode): IEntries {
  const settings = settingsOf(layers)
  const { pageDefaults: _defaults, ...values } = settings
  const names = new Names(namespaceOf(settings), types)
  const { prefix: namespacePrefix, uri: namespaceUri, urn } = names.namespace
  const site: IEntry = { id: names.resolve('#website'), type: types.get('Site')!, file: 'site.yml', name: '', values: { ...values, namespacePrefix, namespaceUri, urn: settings.urn ?? urn }, written: layers.at(-1)!.site, level: layers.length - 1 }

  const { merged, removed } = merge(layers, types)
  const withIds = merged.map((entry) => ({ ...entry, id: names.idFor(entry) }))
  for (const { id, name, type, values: own } of withIds) names.add(type, name, own, id)
  const identified = withVersionOf(withIds, (name) => names.resolve(String(name)))
  const leftOut: ILeftOut[] = removed.map(({ name, type }) => ({ id: names.idOf(name, type.name), url: name, names: [type.is('Page') ? name : `${type.is('Reference') ? 'link' : fileName(type.name)}:${name}`] }))

  /* A page of the site's own takes the place of one of the base with its address, or that shows its collection. So
     does removing that collection */
  const isReplaced = ({ level, text, type, values: { collection }, name }: IEntry) => text !== undefined && type.is('Page') && (
    identified.some((other) => other.text !== undefined && other.level > level && (other.name === name || (collection && other.values.collection === collection && !other.values.versionOf)))
    || removed.some((other) => other.type.is('Collection') && other.name === collection))

  const defaultsFor = (entry: IEntry) => withDefaults(entry, layers.map((layer) => layer.site.pageDefaults), settings)
  const entries: IEntry[] = []
  for (const entry of identified) {
    if (!entry.type.is('Page')) entries.push(entry)
    else if (isReplaced(entry)) {
      if (!identified.some(({ level, name }) => level > entry.level && name === entry.name)) leftOut.push({ id: entry.id, url: entry.name, names: [entry.name] })
    } else {
      const page = { ...entry, values: defaultsFor(entry) }
      const reason = reasonToLeaveOut(page.values, mode)
      if (reason) leftOut.push({ id: page.id, url: page.name, reason, names: [page.name] })
      else entries.push(page)
    }
  }
  /* So are the versions of a page that is */
  const isLeftOut = ({ values: { versionOf } }: IEntry) => Boolean(versionOf) && leftOut.some(({ id }) => id === names.resolve(String(versionOf)))
  const versions = entries.filter(isLeftOut).map(({ id, name, values: { versionOf } }): ILeftOut => ({ id, url: name, reason: `${versionOf}, which it is a version of, is left out`, names: [name] }))
  const { language } = Object.assign({}, ...layers.map((layer) => entriesOf(layer.site.pageDefaults)))
  return withTags(withChangelogs(withQueryScript(withoutLeftOut({ types, names, site, entries: entries.filter((entry) => !isLeftOut(entry)), leftOut: [...leftOut, ...versions] })), defaultsFor), language)
}

/* What the layers say of each thing, together, with what the site itself has first. A Markdown page is a thing
   of its own, which replaces one of the base as a whole */
function merge(layers: IFolder[], types: Types): { merged: IEntry[], removed: { type: Type, name: string }[] } {
  const groups = new Map<string, (IWritten & { level: number })[]>()
  for (const level of [...layers.keys()].reverse()) {
    for (const one of layers[level]!.written) {
      const key = one.text === undefined ? `${one.type} ${one.name}` : `${level} ${one.file}`
      groups.set(key, [...groups.get(key) ?? [], { ...one, level }])
    }
  }
  const merged: IEntry[] = []
  const removed: { type: Type, name: string }[] = []
  for (const group of groups.values()) {
    const { name, type } = group[0]!
    /* From the site down to what removes it */
    const end = group.findIndex(({ values }) => values === null)
    const shown = end === -1 ? group : group.slice(0, end)
    if (shown.length > 0) merged.push(entryFrom(shown, types.get(type)!, types))
    else removed.push({ type: types.get(type)!, name })
  }
  return { merged, removed }
}

function entryFrom(shown: (IWritten & { level: number })[], source: Type, types: Types): IEntry {
  const [{ file, name, text, values: written }, { level }] = [shown[0]!, shown.at(-1)!]
  const values: Values = Object.assign({}, ...shown.map((one) => one.values).reverse())
  const type = types.get(String(values.type ?? source.name)) ?? source
  if (!type.is('Page')) return { id: '', type, file, name, values, written: written!, level }
  const { versionNumber, versionOf } = values
  const url = String(values.url ?? (text === undefined ? name : versionOf && versionNumber ? versionUrl(pageUrl(String(versionOf)), versionNumber) : `/${name}`))
  return { id: '', type, file, name: url, values: { ...values, url }, written: written!, level, text }
}

/* Whether it is published is what it says, or else follows from its dates, and the time. Without a date that it
   starts on, that is when it is issued */
function reasonToLeaveOut({ dateIssued, isPublished, publishEndDate, publishStartDate }: Values, mode: Mode): string | undefined {
  if (isPublished === false) return 'isPublished is false'
  if (isPublished === true || mode === 'dev') return undefined
  /* A mistake, which a page that is left out couldn't be found to have */
  if (isDate(publishStartDate) && isDate(publishEndDate) && timestamp(publishEndDate) <= timestamp(publishStartDate)) return undefined
  const isLater = (date: unknown) => typeof date === 'string' && timestamp(date) > Date.now()
  const [key, start] = publishStartDate ? ['publishStartDate', publishStartDate] : ['dateIssued', dateIssued]
  if (isLater(start)) return `its ${key}, ${start}, is in the future`
  return typeof publishEndDate === 'string' && timestamp(publishEndDate) <= Date.now() ? `its publishEndDate, ${publishEndDate}, has passed` : undefined
}

/* Nothing refers to what is left out, or has a reference to it */
function withoutLeftOut(all: IEntries): IEntries {
  const { entries, leftOut, names, site } = all
  if (leftOut.length === 0) return all
  const gone = new Set(leftOut.map(({ id }) => id))
  /* Nor to a place in a page that is */
  const goneReferences = entries.filter(({ type, values: { target } }) => type.is('Reference') && typeof target === 'string' && gone.has(names.resolve(target).replace(/#.*$/, '')))
  for (const { id } of goneReferences) gone.add(id)
  const isGone = (value: unknown, type: string) =>
    gone.has(isObject(value) ? names.resolve(String(value.url ?? '#')) : names.idOf(String(value), type))
  const without = (entry: IEntry): IEntry => ({
    ...entry,
    values: Object.fromEntries(Object.entries(entry.values).map(([key, value]) => {
      const [type] = entry.type.properties.get(key)?.classes ?? []
      if (!type || value === null) return [key, value]
      return [key, Array.isArray(value) ? value.filter((one) => !isGone(one, type)) : isGone(value, type) ? null : value]
    })),
  })
  return {
    ...all,
    leftOut: [...leftOut, ...goneReferences.map(({ id, name }) => ({ id, url: '', names: [`link:${name}`] }))],
    site: without(site),
    entries: entries.filter(({ id }) => !gone.has(id)).map(without),
  }
}

/* Two things can't have the same address, nor can the files of a page and another */
export function checkUnique({ entries, names }: IEntries): string[] {
  const seen = new Map<string, IEntry>()
  const addressesOf = ({ id, values: { format, url } }: IEntry) => [id, ...(typeof url === 'string' && !extensionOf(url) ? list(format).map((extension) => names.resolve(fileUrl(url, String(extension)))) : [])]
  /* What only this package needs can be named as something else is, such as a term */
  return entries.filter(({ type }) => !type.isInternal).flatMap((entry) => {
    const addresses = addressesOf(entry)
    const taken = addresses.find((address) => seen.has(address))
    const other = seen.get(taken ?? '')
    for (const address of addresses) seen.set(address, entry)
    return other ? [`${placeOf(entry)} has the address of ${placeOf(other)}: ${taken}`] : []
  })
}
