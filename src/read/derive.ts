/* What follows from the entries of a site, as the same keys have it: what a page is published as,
   its versions and its series, the members of each collection, and all that the site has. */
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { orderFrom } from '../utils/order.ts'
import { extensionOf, fileUrl, OFFLINE } from '../utils/url.ts'
import type { IEntries, IEntry } from './entries.ts'
import type { Values } from './folder.ts'
import { isQueried } from './query.ts'
import { versionsAmong } from './versions.ts'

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
  const versionsOf = versionsAmong(pages, at)
  const titles = new Map(pages.map(({ id, values: { language, title } }) => [id, typeof title === 'string' ? { [String(language ?? 'und')]: title } : title]))

  /* Without a format, for an extension of none */
  const file = (url: string): Values => ({ type: 'File', url, identifier: identifierOf(url), format: formatOf(url) })
  const formatOf = (url: string) => {
    const id = names.idOf(extensionOf(url) ?? '', 'Format')
    return entries.some((entry) => entry.id === id) ? id : null
  }

  const describePage = (page: IEntry): Values => {
    const { id, name: url, values } = page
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
      ...versionsOf(page),
    }
  }

  /* One is internal when it is to something of the site, and has the title of a page that it is to */
  const describeReference = ({ name, values: { target, title } }: IEntry): Values => ({
    identifier: name,
    title: title ?? titles.get(at(target)) ?? null,
  })
  const referenceType = (target: unknown) => (at(target).startsWith(names.namespace.uri) ? 'InternalReference' : 'ExternalReference')

  /* The members of a collection are the things of its type exactly: pages that are HTML, but for earlier versions, and that
     of what isn't there, or can't be without a connection, and references of the site's own, but not those to a place in the page */
  const membersOf = ({ values: { memberType } }: IEntry): string[] => idsOf(entries.filter(({ id, level, name, type, values: { format, target, versionOf } }) => {
    if (type.is('Page')) return type.name === memberType && list(format).includes('html') && id !== notFoundPage && name !== OFFLINE && !versionOf
    if (type.is('Reference')) return level > 0 && referenceType(target) === memberType && !String(target).startsWith('#')
    return type.name === memberType
  }))

  /* What its members are in the order of, as things, with the addresses of the properties */
  const orderOf = ({ values: { memberType, orderBy } }: IEntry): Values[] => list(orderBy).flatMap((text) => {
    const order = orderFrom(text)
    const path = types.get(String(memberType))?.properties.get(order?.orderProperty ?? '')?.path
    return path ? [{ type: 'Ordering', orderProperty: path, orderDirection: order?.isDescending ? 'Descending' : 'Ascending' }] : []
  })

  const apart = [idOf('feed'), idOf('robots'), notFoundPage]

  /* By the type that a thing is of, the first that it is */
  const DESCRIBE: Record<string, (entry: IEntry) => Values> = {
    Page: describePage,
    File: ({ name }) => file(name),
    Reference: describeReference,
    PageSeries: ({ name }) => ({ identifier: name }),
    Collection: (entry) => ({ identifier: entry.name, orderBy: orderOf(entry), member: isQueried(entry) ? [] : membersOf(entry) }),
    Identifiable: ({ name }) => ({ identifier: name }),
  }
  const describe = (entry: IEntry): Values => Object.entries(DESCRIBE).find(([type]) => entry.type.is(type))?.[1](entry) ?? {}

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
