/* Publishes the files that a site has no template for, from the sources that data/asset.yml gives
   each: copied, combined, or bundled. */
import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build, transform, type Plugin } from 'esbuild'
import { PACKAGE } from '../read/mod.ts'
import { Asset, type IPublication } from '../site/mod.ts'
import { as } from '../utils/thing.ts'

/* The name of the template that a source is, such as favicon for template/favicon.ts */
export const templateIn = (source: string): string | undefined => /^template\/([^/]+)\.[jt]s$/.exec(source)?.[1]

const isPackage = (source: string) => !source.startsWith('asset/') && !/\.[a-z0-9]+$/i.test(source)

/* Where a source is: in the site's folder, or in this package, whose TypeScript is JavaScript once it is
   compiled. An npm package is where the folder that has it is */
export function findSource(folder: string, source: string): string | undefined {
  if (isPackage(source)) return [folder, PACKAGE].find((from) => ancestors(from).some((parent) => existsSync(path.join(parent, 'node_modules', source))))
  return [path.join(folder, source), path.join(PACKAGE, source), path.join(PACKAGE, source.replace(/\.ts$/, '.js'))].find((file) => existsSync(file))
}

const ancestors = (folder: string): string[] => (path.dirname(folder) === folder ? [folder] : [folder, ...ancestors(path.dirname(folder))])

export async function publishAssets({ site }: IPublication, folder: string, output: string): Promise<void> {
  const assets = [...site.assets].map((file) => as(Asset, file))
  /* Those that are npm packages, by name, which scripts share */
  const packages = new Map(assets.flatMap(({ sources: [source = ''], url }): [string, string][] => (isPackage(source) ? [[source, url!]] : [])))
  await Promise.all(assets.filter(({ sources }) => !sources.some(templateIn)).map(async ({ sources, url }) => {
    /* A file has the name that its address encodes */
    const file = path.join(output, decodeURIComponent(url!))
    await mkdir(path.dirname(file), { recursive: true })
    await publish(sources, file, (source) => findSource(folder, source)!, packages)
  }))
}

async function publish(sources: string[], file: string, find: (source: string) => string, packages: Map<string, string>): Promise<void> {
  const [source = ''] = sources
  if (sources.length > 1) {
    const texts = await Promise.all(sources.map((name) => readFile(find(name), 'utf8')))
    const loader = path.extname(file) === '.css' ? 'css' : 'js'
    await writeFile(file, (await transform(texts.join('\n'), { loader, minify: true, logLevel: 'warning' })).code)
  } else if (path.extname(source) === path.extname(file)) await copyFile(find(source), file)
  else {
    await build({
      ...(isPackage(source) ? { stdin: { contents: `export * from '${source}'`, resolveDir: find(source) } } : { entryPoints: [find(source)], plugins: [shared(packages)] }),
      outfile: file,
      bundle: true,
      format: 'esm',
      minify: true,
      logLevel: 'warning',
    })
  }
}

/* The imports of a package that the site publishes point to it, rather than have a copy each */
const shared = (packages: Map<string, string>): Plugin => ({
  name: 'shared',
  setup: ({ onResolve }) => onResolve({ filter: /^[^./]/ }, ({ path: name }) => (packages.has(name) ? { path: packages.get(name)!, external: true } : undefined)),
})

