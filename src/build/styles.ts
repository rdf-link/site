/* Publishes the package's stylesheets. */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { transform } from 'esbuild'

const STYLES = path.join(import.meta.dirname, '../style')

/* The stylesheets that come first, in this order: variables, then the page
   layout, then the defaults. The others follow in alphabetical order */
const FIRST = ['root.css', 'layout.css', 'base.css']

/* Combines the package's stylesheets into /css/styles.css, minified */
export async function publishStyles(output: string): Promise<void> {
  const files = (await readdir(STYLES)).filter((file) => file.endsWith('.css') && !FIRST.includes(file)).sort()
  const styles = await Promise.all([...FIRST, ...files].map((file) => readFile(path.join(STYLES, file), 'utf8')))
  await mkdir(path.join(output, 'css'), { recursive: true })
  const { code } = await transform(styles.join('\n'), { loader: 'css', minify: true, logLevel: 'warning' })
  await writeFile(path.join(output, 'css/styles.css'), code)
}
