/* What follows from the entries of a site, as the same keys have it: what a page is published as,
   its versions and its series, the members of each collection, and all that the site has. */
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { extensionOf, fileUrl } from '../utils/url.ts'
import type { IEntries, IEntry } from './entries.ts'
import type { Values } from './folder.ts'

/* Each entry with those values too */
export function derive({ entries, names, site, types }: IEntries): IEntry[] {
  const at = (name: unknown) => names.resolve(String(name))
  const idsOf = (some: IEntry[]) => some.map(({ id }) => id)
  const of = (type: string) => entries.filter((entry) => entry.type.is(type))
  const pages = of('Page')
  const series = of('PageSeries')
  /* None of what a site is without */
  const idOf = (key: string) => (site.values[key] ? at(site.values[key]) : undefined)
  const [shapesGraph, notFoundPage] = [idOf('shapesGraph'), idOf('notFoundPage')]
  /* The pages that are an earlier version of another */
  const versions = new Set(pages.flatMap(({ id, values }) => priorVersions(values).map(({ url }) => at(url)).filter((version) => version !== id)))
  const titles = new Map(pages.map(({ id, values: { language, title } }) => [id, typeof title === 'string' ? { [String(language ?? 'und')]: title } : title]))

  /* Without a format, for an extension of none */
  const file = (url: string): Values => ({ type: 'File', url, identifier: identifierOf(url), format: formatOf(url) })
  const formatOf = (url: string) => {
    const id = names.idOf(extensionOf(url) ?? '', 'Format')
    return entries.some((entry) => entry.id === id) ? id : null
  }

  const describePage = ({ id, name: url, values }: IEntry): Values => {
    /* That of an address with an extension is its only file */
    const files = extensionOf(url) ? [] : list(values.format).map((extension) => fileUrl(url, String(extension)))
    const markdown = files.find((name) => extensionOf(name) === 'md')
    return {
      ...(extensionOf(url) && { type: 'File' }),
      identifier: identifierOf(url),
      content: markdown && at(markdown),
      hasFormat: files.map((name) => ({ id: at(name), ...file(name), shapesGraph: extensionOf(name) === 'ttl' ? shapesGraph : null })),
      series: idsOf(series.filter(({ values: { page } }) => list(page).some((name) => at(name) === id))),
      contribution: list(values.contribution).map((one) => ({ type: 'PageContribution', ...entriesOf(one) })),
      translation: list(values.translation).map(entriesOf).map(({ language, url: other }) => ({ id: at(other), language })),
      ...(versions.has(id) ? { priorVersion: priorVersions(values).map(described) } : describeVersions(id, url, values)),
    }
  }

  const described = ({ url, versionNumber }: Values) => ({ id: at(url), versionNumber })

  /* The versions of a page are things of their own, that it is what they are versions of: the current
     one, which only has an identifier, such as /guide/1.1, then the earlier ones */
  const describeVersions = (id: string, url: string, values: Values): Values => {
    const { versionNumber } = values
    const prior = priorVersions(values).map((version) => ({ ...described(version), versionOf: id }))
    const priorIds = prior.map((version) => version.id)
    if (!versionNumber) return { priorVersion: null, version: prior }
    const current = at(`${url === '/' ? '' : url}/${encodeURIComponent(String(versionNumber))}`)
    return {
      priorVersion: null,
      version: [{ id: current, type: 'Versionable', versionNumber, versionOf: id, priorVersion: priorIds }, ...prior],
      versionHistory: [current, ...priorIds],
    }
  }

  /* One is internal when it is to something of the site, and has the title of a page that it is to */
  const describeReference = ({ name, values: { target, title } }: IEntry): Values => ({
    identifier: name,
    title: title ?? titles.get(at(target)) ?? null,
  })
  const referenceType = (target: unknown) => (at(target).startsWith(names.namespace.uri) ? 'InternalReference' : 'ExternalReference')

  /* The members of a collection are the things of its type exactly: pages that are HTML, but for that of what
     isn't there, and references of the site's own, but not those to a place in the page */
  const membersOf = ({ values: { memberType } }: IEntry): string[] => idsOf(entries.filter(({ id, level, type, values: { format, target } }) => {
    if (type.is('Page')) return type.name === memberType && list(format).includes('html') && id !== notFoundPage
    if (type.is('Reference')) return level > 0 && referenceType(target) === memberType && !String(target).startsWith('#')
    return type.name === memberType
  }))

  const apart = [idOf('feed'), idOf('robots'), notFoundPage]

  const describe = (entry: IEntry): Values => {
    const { name, type } = entry
    if (type.is('Page')) return describePage(entry)
    if (type.is('File')) return file(name)
    if (type.is('Reference')) return describeReference(entry)
    return { ...(type.is('Identifiable') && { identifier: name }), ...(type.name === 'Collection' && { member: membersOf(entry) }) }
  }

  return [
    {
      ...site,
      values: {
        ...site.values,
        page: idsOf(pages).filter((id) => !apart.includes(id)),
        /* Its stylesheets and scripts first, in their order, as what is named first comes first in the graph */
        asset: [...new Set([...[site.values.stylesheet, site.values.script].flatMap(list).map(at), ...idsOf(of('File'))])],
        reference: idsOf(of('Reference')),
      },
    },
    ...entries.map((entry) => ({
      ...entry,
      ...(entry.type.is('Reference') && { type: types.get(referenceType(entry.values.target))! }),
      values: { ...entry.values, ...describe(entry) },
    })),
  ]
}

/* None for the homepage, whose URI is that of the namespace itself */
const identifierOf = (url: string) => url.slice(1) || null

/* Each with its url, whether it is written alone or not */
const priorVersions = ({ priorVersion }: Values): Values[] => list(priorVersion).map((version) => (typeof version === 'string' ? { url: version } : entriesOf(version)))
