/* What the script of a query needs of the site, as the module site:results, which is made as the script is
   bundled: the types of the members, and their templates. So browsers run the same ones as the build. */
import { Collection } from '../object/page/mod.ts'
import type { Plugin } from 'esbuild'
import type { IPublication } from '../site/mod.ts'
import type { Type, Types } from '../model/mod.ts'
import { PAGE } from '../vocabulary/mod.ts'

/* A type, those that it is a subclass of, and those of its properties, however far */
function closure(type: Type, types: Types, found = new Set<Type>()): Set<Type> {
  if (found.has(type)) return found
  found.add(type)
  for (const other of [...type.parents, ...[...type.properties.values()].flatMap(({ classes }) => classes.flatMap((name) => types.get(name) ?? []))]) closure(other, types, found)
  return found
}

function moduleOf({ site, types }: IPublication, findTemplate: (name: string) => string): string {
  const collections = [...site.dataset.match(undefined, site.factory.namedNode(PAGE.endpoint))].map(({ subject }) => new Collection(subject, site.dataset, site.factory))
  const members = collections.flatMap((collection) => types.memberTypeOf(collection) ?? [])
  const needed = new Set(members.flatMap((type) => [...closure(type, types)]))
  const sources = types.sources.filter(({ name }) => needed.has(types.get(name)!))
  /* Things that have a page show as a link to it, rather than with a template */
  const templates = [...new Set(members.filter((type) => !type.is('Page') && !type.is('Reference')).flatMap(({ template }) => template ?? []))]
  const imported = (file: string, name: string) => `import ${name} from ${JSON.stringify(file)}\n`
  return `${templates.map((name, index) => imported(findTemplate(name), `template${index}`)).join('')}${sources.map(({ objectFile }, index) => (objectFile ? imported(objectFile, `object${index}`) : '')).join('')}
export default {
  url: ${JSON.stringify(site.url)},
  templates: { ${templates.map((name, index) => `${JSON.stringify(name)}: template${index}`).join(', ')} },
  sources: [${sources.map(({ object: _object, objectFile, ...source }, index) => `{ ...${JSON.stringify(source)}, object: ${objectFile ? `object${index}` : 'undefined'} }`).join(', ')}],
}`
}

export const results = (publication: IPublication, findTemplate: (name: string) => string): Plugin => ({
  name: 'results',
  setup: ({ onLoad, onResolve }) => {
    onResolve({ filter: /^site:results$/ }, ({ path }) => ({ path, namespace: 'site' }))
    onLoad({ filter: /.*/, namespace: 'site' }, () => ({ contents: moduleOf(publication, findTemplate), loader: 'js', resolveDir: publication.folders[0]! }))
  },
})
