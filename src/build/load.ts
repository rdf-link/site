/* From a site's folder to what there is to publish, in steps: its files are read, and each thing that
   they say becomes an entry, with its defaults. The entries become a knowledge graph, which
   is validated. The site is an object that reads that graph. */
import { Site } from '@rdf-link/object/site'
import { DataFactory, Store } from 'n3'
import { problemsInTypes, Types } from '../model/mod.ts'
import { graphOf, problemsIn, problemsInEntries, PUBLISHED, readable, shapesOf } from '../rdf/mod.ts'
import { checkQueries, checkUnique, checkVersions, derive, entriesFrom, pageFormats, placeOf, readLayers, settingsOf, typesIn, withQueries, type ILeftOut, type Mode } from '../read/mod.ts'
import type { IPublication } from '../site/mod.ts'
import { stopFor } from '../utils/error.ts'
import { entriesOf } from '../utils/object.ts'
import type { ITemplate } from '../view/mod.ts'
import { findSource } from './asset.ts'

export interface ILoadedSite extends IPublication {
  /* The pages that it doesn't publish, which it knows nothing of */
  unpublished: ILeftOut[]
}

export async function loadSite(source: string, mode: Mode = 'prod'): Promise<ILoadedSite> {
  const layers = await readLayers(source)
  const { url } = settingsOf(layers)
  const { sources, problems } = typesIn(layers)
  stopFor([
    ...(typeof url === 'string' && /^https?:\/\/[^\s/?#]+$/.test(url) ? [] : ['site.yml: url must be the address of the site, without a path, such as https://example.org']),
    ...layers.flatMap((layer) => layer.problems),
    ...problems,
    ...problemsInTypes(sources),
  ])

  const types = new Types(sources)
  const templates: Record<string, ITemplate> = Object.assign({}, ...layers.map((layer) => layer.templates))
  /* A file of a layer comes before one of its base with the same path */
  const folders = layers.map((layer) => layer.path).reverse()
  const all = entriesFrom(layers, types, mode)
  const queries = new Map(layers.flatMap((layer) => Object.entries(layer.queries)))
  const formats = pageFormats(all.entries.filter(({ type }) => type.name === 'Format').map(({ values }) => values))
  const problemsWritten = [...problemsInEntries(layers, all, { formats: [...formats.keys()], templates: Object.keys(templates) }, (name) => findSource(folders, name) !== undefined), ...checkUnique(all), ...checkVersions(all), ...checkQueries(all, queries)]

  const { entries, leftOut, names, site } = all
  const { language } = Object.assign({}, ...layers.map((layer) => entriesOf(layer.site.pageDefaults)))
  const shapes = await shapesOf(types, names.resolve(String(site.values.shapesGraph ?? '#shapes')))
  /* What has a problem already is left out of the graph, for what only the graph shows of the rest to be found too */
  const describe = async () => {
    const nodes = withQueries(derive(readable(all)), queries)
    return { graph: await graphOf(nodes, types, names, language), nodes }
  }
  const { graph, nodes } = await describe().catch((error) => {
    stopFor(problemsWritten)
    throw error
  })
  /* Others with the same thing can follow from the first */
  const known = nodes.map(placeOf).filter((place) => problemsWritten.some((problem) => problem.startsWith(`${place}: `) || problem.startsWith(`${place} has `))).map((place) => `${place}: `)
  const problemsRead = await problemsIn(graph.data, new Store([...PUBLISHED, ...shapes]), nodes, names)
  stopFor([...problemsWritten, ...problemsRead.filter((problem) => !known.some((place) => problem.startsWith(place)))])

  return {
    site: new Site(DataFactory.namedNode(site.id), graph.data, DataFactory),
    types,
    templates,
    unusedTemplates: new Set(Object.keys(layers.at(-1)!.templates)),
    formats,
    folders,
    files: new Map(entries.flatMap(({ file, id, text, values }) => (text === undefined ? [] : [[id, { file, text, values }]]))),
    graphs: graph.byPage,
    shapes,
    leftOut: new Set(leftOut.flatMap(({ names: some }) => some)),
    unpublished: leftOut.filter(({ reason }) => reason),
  }
}
