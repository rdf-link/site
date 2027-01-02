/* A site and those that it is based on: each is a folder with a site.yml, whose base is another, down to
   that of every site, which is in this package, and has none. */
import path from 'node:path'
import type { ITypeSource } from '../model/mod.ts'
import { SiteError } from '../utils/error.ts'
import { readFolder, type IFolder, type Values } from './folder.ts'

/* As a site names it */
const NAME = '@rdf-link/site'

/* The base of every site */
export const BASE = path.join(import.meta.dirname, '../default')

/* From the base of every site to the site itself */
export async function readLayers(folder: string, above: string[] = []): Promise<IFolder[]> {
  const layer = await readFolder(folder)
  if (path.resolve(folder) === BASE) return [layer]
  const { base } = layer
  if (typeof base !== 'string') throw new SiteError(`site.yml: base is missing${above.length > 0 ? `, in ${folder}` : ''}: it is what the site is based on, such as "${NAME}", or the folder of another site`)
  const under = base === NAME ? BASE : path.resolve(folder, base)
  if ([...above, path.resolve(folder)].includes(under)) throw new SiteError(`site.yml: base leads back to ${under}`)
  return [...await readLayers(under, [...above, path.resolve(folder)]), layer]
}

/* What they say of the site itself: each replaces what those under it say, and leaves empty what it
   removes. The namespace is that of an address, so a site with an address of its own has none of its base */
export const settingsOf = (layers: IFolder[]): Values => layers.reduce<Values>((under, { site }) => {
  const { namespacePrefix, namespaceUri, ...others } = under
  return { ...(site.url ? others : under), ...site }
}, {})

/* The types of all, by name: each layer adds to what those under it say. Only one can have the model */
export function typesIn(layers: IFolder[]): { sources: ITypeSource[], problems: string[] } {
  const names = [...new Set(layers.flatMap(({ types }) => Object.keys(types)))]
  const problems: string[] = []
  const sources = names.flatMap((name) => {
    const all = layers.map(({ types }) => types[name])
    const at = all.findIndex((links) => links?.model)
    const model = all[at]?.model
    if (!model) {
      problems.push(`site.yml: type: ${name} needs a model, such as model/event.yml, as ${name} is not a type of the base`)
      return []
    }
    if (all.some((links, index) => index > at && links?.model)) problems.push(`site.yml: type: ${name} has a model in the base already, so it can't have another`)
    const last = <Key extends 'list' | 'object' | 'objectFile' | 'script' | 'stylesheet' | 'template'>(key: Key) => all.map((links) => links?.[key]).filter((value) => value !== undefined).at(-1)
    return [{ name, file: model.file, model: model.values, list: last('list'), object: last('object'), objectFile: last('objectFile'), template: last('template'), stylesheet: last('stylesheet'), script: last('script'), hasSource: all.some((links) => links?.hasSource), isOwn: at > 0 }]
  })
  return { sources, problems }
}
