/* The versions of the pages of a site, as the front matter of each gives them: its versionNumber, and
   what it is a versionOf, or its priorVersion, which are pages of the site, or addresses with a
   versionNumber. */
import type { Values } from './folder.ts'
import type { IEntries, IEntry } from './entries.ts'
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { extensionOf, versionUrl } from '../utils/url.ts'
import { placeOf } from './place.ts'

type Resolve = (name: unknown) => string

/* Each with its url, whether it is written alone or not */
const priorVersions = ({ priorVersion }: Values): Values[] => list(priorVersion).map((version) => (typeof version === 'string' ? { url: version } : entriesOf(version)))

/* Each page that another has as its priorVersion says what it is a versionOf too, as if it were written there: the
   current one, from one version to the next */
export function withVersionOf(entries: IEntry[], at: Resolve): IEntry[] {
  const pages = entries.filter(({ type }) => type.is('Page'))
  const next = new Map(pages.flatMap(({ id, values }) => priorVersions(values).map(({ url }) => [at(url), id] as const).filter(([version]) => version !== id)))
  for (const { id, values } of pages) if (values.versionOf) next.set(id, at(values.versionOf))
  const currentOf = (id: string, seen = [id]): string => {
    const after = next.get(id)
    return after === undefined || seen.includes(after) ? id : currentOf(after, [...seen, after])
  }
  const names = new Map(pages.map(({ id, name }) => [id, name]))
  return entries.map((page) => (page.values.versionOf || !names.has(page.id) || !next.has(page.id) ? page : { ...page, values: { ...page.values, versionOf: names.get(currentOf(page.id)) } }))
}

/* What follows for each page: its versions, or, for one of those, the ones before it */
export function versionsAmong(pages: IEntry[], at: Resolve): (page: IEntry) => Values {
  const byId = new Map(pages.map((page) => [page.id, page]))
  /* One of the site has its versionNotes in its own file */
  const described = ({ url, versionNotes, versionNumber }: Values) => ({ id: at(url), versionNotes, versionNumber: versionNumber ?? byId.get(at(url))?.values.versionNumber })
  const named = new Set(pages.flatMap(({ id, values }) => priorVersions(values).map(({ url }) => at(url)).filter((version) => version !== id)))
  /* Those that say what they are a version of, by that. Any that a priorVersion names has its place there */
  const byCurrent = new Map<string, IEntry[]>()
  for (const page of pages) {
    if (!page.values.versionOf || named.has(page.id)) continue
    const current = at(page.values.versionOf)
    byCurrent.set(current, [...byCurrent.get(current) ?? [], page])
  }

  /* Those before the current one, the latest first: by their numbers, then in the order that priorVersion has them in, with
     those that each of them has in turn */
  const before = ({ id, values }: IEntry) => {
    const numbered = (byCurrent.get(id) ?? []).map(({ name: url, values: { versionNumber } }): Values => ({ url, versionNumber }))
      .sort((a, b) => String(b.versionNumber).localeCompare(String(a.versionNumber), 'en', { numeric: true }))
    const found = new Map<string, ReturnType<typeof described>>()
    const queue = [...numbered, ...priorVersions(values)]
    for (const version of queue) {
      const one = described(version)
      if (one.id === id || found.has(one.id)) continue
      found.set(one.id, one)
      queue.push(...priorVersions(byId.get(one.id)?.values ?? {}))
    }
    return [...found.values()]
  }

  return (page) => {
    const { id, name: url, values: { versionNotes, versionNumber, versionOf } } = page
    const current = byId.get(versionOf ? at(versionOf) : id)
    const prior = current ? before(current) : []
    if (versionOf) return { priorVersion: prior.slice(prior.findIndex((version) => version.id === id) + 1) }

    /* The versions of a page are things of their own, that it is what they are versions of: the current
       one, which only has an identifier, such as /guide/1.1, then the earlier ones */
    const version = prior.map((one) => ({ ...one, type: 'Versionable', versionOf: id }))
    if (!versionNumber) return { priorVersion: null, version }
    const latest = at(versionUrl(url, versionNumber))
    const priorVersion = prior.map((one) => one.id)
    return {
      priorVersion: null,
      version: [{ id: latest, type: 'Versionable', versionNotes, versionNumber, versionOf: id, priorVersion }, ...version],
      versionHistory: [latest, ...priorVersion],
    }
  }
}

/* A version is one of a page of the site that isn't a version itself, and has a number of its own */
export function checkVersions({ entries, names }: IEntries): string[] {
  const pages = new Map(entries.filter(({ type }) => type.is('Page')).map((page) => [page.id, page]))
  /* Such as a copy that still has the url of the page, which others would then be versions of */
  const same = entries.filter(({ id, written: { versionOf } }) => versionOf && names.resolve(String(versionOf)) === id)
  if (same.length > 0) return same.map((page) => `${placeOf(page)}: versionOf names ${page.values.versionOf}, which has the same address: remove its url, or give it another`)
  return [...pages.values()].filter(({ values }) => values.versionOf).flatMap((page) => {
    const { name: url, text, values: { versionNumber, versionOf }, written } = page
    const current = pages.get(names.resolve(String(versionOf)))
    const isWritten = Boolean(written.versionOf)
    const say = (problem: string, of = page) => `${placeOf(of)}: ${problem}`
    if (!current) return [say(`versionOf names ${versionOf}, which is not a page on this site`)]
    if (current.values.versionOf) return [say(isWritten ? `versionOf names ${versionOf}, which is a version of ${current.values.versionOf} itself` : `is a priorVersion of ${versionOf}, which is a version of it too`)]
    return [
      ...(isWritten && !versionNumber ? [say(`versionNumber is missing: it says which version of ${current.name} this is`)] : []),
      ...(isWritten && !current.values.versionNumber ? [say(`versionNumber is missing, as ${placeOf(page)} is a version of it`, current)] : []),
      ...(versionNumber && versionNumber === current.values.versionNumber ? [say(`versionNumber is ${versionNumber}, which is that of ${current.name}, the current version`)] : []),
      ...(isWritten && versionNumber && text !== undefined && !written.url && (!/^\w[\w.~-]*$/.test(String(versionNumber)) || extensionOf(url)) ? [say(`versionNumber can't be the end of its address, ${url}: give it a url`)] : []),
    ]
  })
}
