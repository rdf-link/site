/* What follows from the entries of a site, as the same keys have it: what a page is published as,
   its versions and its series, the members of each collection, and all that the site has. */
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { extensionOf, fileUrl } from '../utils/url.ts'
import { resolve } from './address.ts'
import type { IEntries, IEntry } from './entries.ts'
import type { Values } from './folder.ts'

/* Each entry as a node of JSON-LD */
export function derive({ data, namespace, site, types }: IEntries): IEntry[] {
  const at = (name: unknown) => resolve(String(name), namespace)
  const idsOf = (entries: IEntry[]) => entries.map(({ id }) => id)
  const { asset = [], page: pages = [], reference: references = [], 'page-series': series = [], collection: collections = [], ...others } = data
  const hasShapes = asset.some(({ name }) => name === '/shapes.ttl')
  /* The pages that are an earlier version of another */
  const versions = new Set(pages.flatMap(({ id, values }) => priorVersions(values).map(({ url }) => at(url)).filter((version) => version !== id)))
  const titles = new Map(pages.map(({ id, values: { language, title } }) => [id, typeof title === 'string' ? { [String(language ?? 'und')]: title } : title]))

  const file = (url: string): Values => ({ type: 'File', url, identifier: identifierOf(url), format: extensionOf(url) })

  const describePage = (entry: IEntry): Values => {
    const { id, values } = entry
    const url = String(values.url)
    const own = types.find(({ name }) => name === values.type)
    /* That of an address with an extension is its only file */
    const files = extensionOf(url) ? [] : list(values.format).map((extension) => fileUrl(url, String(extension)))
    const markdown = files.find((name) => extensionOf(name) === 'md')
    return {
      ...values,
      type: [values.type, ...(own ? ['Page'] : []), ...(extensionOf(url) ? ['File'] : [])],
      identifier: identifierOf(url),
      /* Which can be a series */
      collection: list(values.collection).map((name) => series.filter((one) => one.name === name).map(({ id: address }) => ({ '@id': address }))[0] ?? name),
      content: markdown && at(markdown),
      hasFormat: files.map((name) => ({ id: at(name), ...file(name), shapesGraph: hasShapes && extensionOf(name) === 'ttl' ? at('/shapes.ttl') : null })),
      series: idsOf(series.filter(({ values: { page } }) => list(page).some((name) => at(name) === id))),
      contribution: list(values.contribution).map((one) => ({ type: 'PageContribution', ...entriesOf(one) })),
      translation: list(values.translation).map(entriesOf).map(({ language, url: other }) => ({ id: at(other), language })),
      ...(versions.has(id) ? { priorVersion: priorVersions(values).map((version) => described(version)) } : describeVersions(entry)),
    }
  }

  const described = ({ url, versionNumber }: Values) => ({ id: at(url), versionNumber })

  /* The versions of a page are things of their own, that it is what they are versions of: the current
     one, which only has an identifier, such as /guide/1.1, then the earlier ones */
  const describeVersions = ({ id, values }: IEntry): Values => {
    const { url, versionNumber } = values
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
  const describeReference = ({ id, values }: IEntry): Values => ({
    ...values,
    id,
    type: at(values.target).startsWith(namespace.uri) ? 'InternalReference' : 'ExternalReference',
    title: values.title ?? titles.get(at(values.target)) ?? null,
  })
  const describedReferences = references.map((entry) => ({ ...entry, values: describeReference(entry) }))

  /* The members of a collection of what the site has already are those of the type exactly: pages that
     are HTML, the references of its own, but not those to a place in the page. Others are in the file
     of data with its name */
  const membersOf = ({ name, values: { memberType } }: IEntry): string[] => {
    if (others[name] && memberType !== 'Author') return idsOf(others[name])
    if (memberType === 'Author') return idsOf(others.author ?? [])
    if (memberType === 'PageSeries') return idsOf(series)
    if (memberType === 'ExternalReference' || memberType === 'InternalReference') {
      return idsOf(describedReferences.filter(({ isOwn, values: { target, type } }) => isOwn && type === memberType && !String(target).startsWith('#')))
    }
    return idsOf(pages.filter(({ values: { format, type, url } }) => type === memberType && list(format).includes('html') && url !== '/404'))
  }

  const isOf = (type: string) => pages.filter(({ values }) => values.type === type)
  const notFound = pages.filter(({ values }) => values.url === '/404')
  const served = [...isOf('FeedPage').slice(0, 1), ...isOf('RobotsPage').slice(0, 1), ...notFound]
  const withValues = (entries: IEntry[], describe: (entry: IEntry) => Values) => entries.map((entry) => ({ ...entry, values: describe(entry) }))

  return [
    {
      ...site,
      values: {
        ...site.values,
        page: idsOf(pages.filter((page) => !served.includes(page))),
        feed: idsOf(isOf('FeedPage'))[0],
        robots: idsOf(isOf('RobotsPage'))[0],
        notFoundPage: idsOf(notFound)[0],
        /* Its stylesheets first, in their order, as what is named first comes first in the graph */
        asset: [...new Set([...list(site.values.stylesheet).map(at), ...idsOf(asset)])],
        reference: idsOf(references),
      },
    },
    ...withValues(pages, describePage),
    ...withValues(asset, ({ name, values }) => ({ ...values, ...file(name) })),
    ...withValues(collections, (entry) => ({ ...entry.values, identifier: entry.name, member: membersOf(entry) })),
    ...withValues(series, ({ name, values }) => ({ ...values, identifier: name })),
    ...withValues(describedReferences, ({ name, values }) => ({ ...values, identifier: name })),
    ...withValues(Object.values(others).flat(), ({ name, values }) => ({ ...values, identifier: name })),
  ]
}

/* None for the homepage, whose URI is that of the namespace itself */
const identifierOf = (url: string) => url.slice(1) || null

/* Each with its url, whether it is written alone or not */
const priorVersions = ({ priorVersion }: Values): Values[] => list(priorVersion).map((version) => (typeof version === 'string' ? { url: version } : entriesOf(version)))
