/* Serves a built site, and builds it at the start and whenever one of its files
   changes, or one of what it is based on, or of this package. Open pages then reload, with a script that
   is added to them as they are served, and isn't in the files.

   Addresses work as on GitHub Pages: /articles is articles.html, and a missing
   page is 404.html. Unlike there, /articles can also be articles.ttl, for a request that
   prefers Turtle. */
import { spawn } from 'node:child_process'
import { readFile, readdir, stat } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { BASE, pageFormats, readLayers, type Mode } from '../read/mod.ts'
import { list } from '../utils/list.ts'
import { preferredType } from '../utils/negotiation.ts'
import { extensionOf } from '../utils/url.ts'
import type { IBuildOptions } from './build.ts'

const PACKAGE = path.join(import.meta.dirname, '..')

/* cli.ts, or cli.js once compiled */
const CLI = path.join(PACKAGE, `cli${path.extname(import.meta.filename)}`)

/* The formats that every site has */
const FORMATS = (await readLayers(BASE)).flatMap(({ written }) => written).filter(({ type }) => type === 'Format').map(({ values }) => values ?? {})
const PAGE_FORMATS = [...pageFormats(FORMATS).keys()]

/* The media type of a file, with its encoding if it is text */
function contentType(file: string): string {
  const format = FORMATS.find(({ extension }) => list(extension).includes(extensionOf(file)))
  const mediaType = String(format?.mediaType ?? 'application/octet-stream')
  return /^text\/|^application\/xml$/.test(mediaType) ? `${mediaType}; charset=utf-8` : mediaType
}

/* Where open pages wait to be told of a build */
const RELOAD = '/.reload'

const RELOAD_SCRIPT = `<script>new EventSource('${RELOAD}').onmessage = () => location.reload()</script>`

/* Runs until the process is stopped */
export async function serve({ source, output, mode = 'prod', port = 8080 }: IBuildOptions & { port?: number }): Promise<never> {
  /* With those of the sites that it is based on. One that can't be read is an error of the build */
  const bases = await readLayers(source).catch(() => [])
  const folders = [...new Set([source, PACKAGE, ...bases.map((layer) => layer.path)])]
  let built = await snapshot(folders)
  await build(source, output, mode)

  const open = new Set<ServerResponse>()
  const server = createServer(async (request, response) => {
    if (request.url === RELOAD) {
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
      response.flushHeaders()
      open.add(response)
      response.on('close', () => open.delete(response))
      return
    }
    const found = await find(output, request.url ?? '/', request.headers.accept).catch(() => null)
    const { content, type } = found ?? await find(output, '/404') ?? { content: 'Not found', type: 'text/plain; charset=utf-8' }
    if (found?.isNegotiated) response.setHeader('Vary', 'Accept')
    response.writeHead(found ? 200 : 404, { 'Content-Type': type, 'Cache-Control': 'no-store' })
    response.end(type === contentType('.html') ? String(content).replace('</body>', () => `${RELOAD_SCRIPT}</body>`) : content)
  })
  server.listen(port, () => console.log(`Serving http://localhost:${port}, and building on changes. Ctrl+C stops it.`))

  /* Node.js has to be told to stop on Ctrl+C when it is a container's main process */
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit())

  while (true) {
    await wait(500)
    const current = await snapshot(folders).catch(() => built)
    if (current === built) continue
    built = current
    if (await build(source, output, mode)) for (const response of open) response.write('data: built\n\n')
  }
}

/* In a process of its own, so that it loads the templates as they are now,
   and an error, which it prints, doesn't stop the server. Returns whether it
   succeeded */
function build(source: string, output: string, mode: Mode): Promise<boolean> {
  return new Promise((resolve) => {
    spawn(process.execPath, [CLI, 'build', source, output, '--mode', mode], { stdio: 'inherit' })
      .on('exit', (code) => {
        if (code !== 0) console.error('The build failed: fix the error above, and it runs again.')
        resolve(code === 0)
      })
  })
}

/* Every file in the folders with when it last changed. Compared every half
   second rather than watched, as a container isn't always told of changes made
   outside it */
async function snapshot(folders: string[]): Promise<string> {
  const listed = await Promise.all(folders.map((folder) => readdir(folder, { recursive: true, withFileTypes: true })))
  const files = listed.flat().filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name))
  const states = await Promise.all(files.map(async (file) => {
    /* A file can go between being listed and read */
    const state = await stat(file).catch(() => null)
    return `${file} ${state?.mtimeMs} ${state?.size}`
  }))
  return states.sort().join('\n')
}

/* The file at an address, or that of the page there, in the format that the request
   prefers of those it has */
async function find(output: string, url: string, accept?: string): Promise<{ content: Buffer, type: string, isNegotiated: boolean } | null> {
  const { pathname } = new URL(url, 'http://localhost')
  const name = path.join(output, decodeURIComponent(pathname))
  if (name !== output && !name.startsWith(output + path.sep)) return null
  const read = async (file: string) => ({ content: await readFile(file).catch(() => null), type: contentType(file) })
  const { content, type } = await read(name)
  if (content) return { content, type, isNegotiated: false }

  const page = pathname.endsWith('/') ? path.join(name, 'index') : name
  const files = (await Promise.all(PAGE_FORMATS.map((extension) => read(`${page}.${extension}`)))).filter((file) => file.content)
  const mediaTypes = files.map((file) => file.type.split(';')[0]!)
  const found = files[mediaTypes.indexOf(preferredType(accept, mediaTypes) ?? '')]
  return found?.content ? { content: found.content, type: found.type, isNegotiated: files.length > 1 } : null
}
