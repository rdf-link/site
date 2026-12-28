/* From a site's folder to what there is to publish, in steps: its files are read, and each thing that
   they say becomes an entry, with its defaults. The entries become a knowledge graph, which
   is validated. The site is an object that reads that graph. */
import { Site } from '@rdf-link/object/site'
import { DataFactory, Store } from 'n3'
import { contextOf, graphOf, problemsIn, problemsInEntries, problemsInTypes, PUBLISHED, shapesOf } from '../rdf/mod.ts'
import { checkUnique, CONTEXT, derive, entriesFrom, readFolder, type ILeftOut, type Mode } from '../read/mod.ts'
import { Types, type IPublication } from '../site/mod.ts'
import { TEMPLATES, type ITemplate } from '../template/mod.ts'
import { stopFor } from '../utils/error.ts'
import { entriesOf } from '../utils/object.ts'
import { findSource } from './asset.ts'

export interface ILoadedSite extends IPublication {
  /* The pages that it doesn't publish, which it knows nothing of */
  unpublished: ILeftOut[]
}

export async function loadSite(source: string, mode: Mode = 'prod'): Promise<ILoadedSite> {
  const files = await readFolder(source)
  const { url } = files.config
  stopFor(typeof url === 'string' && /^https?:\/\/[^\s/?#]+$/.test(url) ? [] : ['config.yml: url must be the address of the site, without a path, such as https://example.org'])
  stopFor(problemsInTypes(files, CONTEXT as Parameters<typeof problemsInTypes>[1], Object.keys(TEMPLATES)))

  const templates = { ...TEMPLATES, ...files.templates as Record<string, ITemplate> }
  const entries = entriesFrom(files, mode)
  stopFor([...problemsInEntries(files, entries, Object.keys(templates), (name) => findSource(source, name) !== undefined), ...checkUnique(entries)])

  const { data, leftOut, namespace, site, types } = entries
  const nodes = derive(entries)
  const graph = await graphOf(nodes, contextOf(entries), namespace, entriesOf(site.values.pageDefaults ?? files.config.pageDefaults).language)
  const shapes = await shapesOf(types, `${namespace.uri}shapes.ttl`)
  stopFor(await problemsIn(graph.data, new Store([...PUBLISHED, ...shapes]), nodes, namespace))

  return {
    site: new Site(DataFactory.namedNode(site.id), graph.data, DataFactory),
    types: new Types(types),
    templates,
    files: new Map(data.page!.flatMap(({ file, id, text, values }) => (text === undefined ? [] : [[id, { file, text, values }]]))),
    graphs: graph.byPage,
    shapes,
    leftOut: new Set(leftOut.flatMap(({ names }) => names)),
    unpublished: leftOut.filter(({ reason }) => reason),
  }
}
