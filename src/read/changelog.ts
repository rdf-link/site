/* The changelog of each page of the site that has earlier versions there: a page at its address and /changelog, such as
   /guide/changelog, which the page and its versions have as their changelog. One that sets its own, or leaves
   it empty, has none. A page of the site's own at that address takes its place. */
import { list } from '../utils/list.ts'
import { isObject } from '../utils/object.ts'
import { versionUrl } from '../utils/url.ts'
import type { IEntry, IEntries } from './entries.ts'
import type { Values } from './folder.ts'

export function withChangelogs(all: IEntries, withDefaults: (entry: IEntry) => Values): IEntries {
  const { entries, names, types } = all
  const pages = entries.filter(({ type }) => type.is('Page'))
  const ids = new Set(pages.map(({ id }) => id))
  const currentOf = ({ id, values: { versionOf } }: IEntry) => (versionOf ? names.resolve(String(versionOf)) : id)
  const versioned = new Set(pages.filter(({ values }) => values.versionOf).map(currentOf))
  const urls = new Map(pages.filter(({ id, values }) => versioned.has(id) && !values.versionOf && values.changelog === undefined).map(({ id, name }) => [id, versionUrl(name, 'changelog')]))

  const changelogs = pages.filter(({ id }) => urls.has(id) && !ids.has(names.resolve(urls.get(id)!))).map((page): IEntry => {
    const { id, file, name, values: { breadcrumb, language, title } } = page
    const url = urls.get(id)!
    /* Nothing lists it but the versions. Of the lowest level, for any site.yml to say more of it by its address */
    const values: Values = { url, title: titleFrom(title), language, breadcrumb: [...list(breadcrumb), name], template: 'changelog', inFeed: false, inSearch: false, inSitemap: false }
    const entry: IEntry = { id: names.resolve(url), type: types.get('Page')!, file, name: url, values, written: {}, level: 0 }
    return { ...entry, values: withDefaults(entry) }
  })

  const linked = entries.map((entry) => {
    const changelog = entry.type.is('Page') && entry.values.changelog === undefined ? urls.get(currentOf(entry)) : undefined
    return changelog ? { ...entry, values: { ...entry.values, changelog } } : entry
  })
  return { ...all, entries: [...linked, ...changelogs] }
}

/* In each language that the page has one in */
const titleFrom = (title: unknown): unknown => (isObject(title) ? Object.fromEntries(Object.entries(title).map(([tag, text]) => [tag, titleFrom(text)])) : `${title}: changelog`)
