/* Publishes the package's web components to the js folder, minified, with Lit,
   which they share: its modules are combined into one file that browsers can
   load, and the components' imports of lit point to it. */
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { build, type BuildOptions } from 'esbuild'

const COMPONENTS = path.join(import.meta.dirname, '../component')

const LIT = 'lit-core.min.js'

/* Returns the number of files published */
export async function publishScripts(output: string): Promise<number> {
  const folder = path.join(output, 'js')
  /* In TypeScript, or in JavaScript once this package is compiled */
  const files = (await readdir(COMPONENTS)).filter((file) => /(?<!\.d)\.[jt]s$/.test(file))
  const options: BuildOptions = { format: 'esm', minify: true, bundle: true, logLevel: 'warning' }
  await Promise.all([
    build({
      ...options,
      entryPoints: files.map((file) => path.join(COMPONENTS, file)),
      outdir: folder,
      plugins: [{
        name: 'shared-lit',
        setup: ({ onResolve }) => onResolve({ filter: /^lit$/ }, () => ({ path: `./${LIT}`, external: true })),
      }],
    }),
    build({
      ...options,
      stdin: { contents: "export * from 'lit'", resolveDir: COMPONENTS },
      outfile: path.join(folder, LIT),
    }),
  ])
  return files.length + 1
}
