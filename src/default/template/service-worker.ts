/* The service worker, which keeps a copy of what a reader opens, to show it again without a connection.
   With one, everything is from the network, so that nothing is ever out of date. A page without a copy is
   /offline instead.

   It starts with what every page needs, and the pages that are open as it is installed. */
import type { Page } from '../../object/page/mod.ts'
import { SERVICE_WORKER } from '../../site/mod.ts'
import { OFFLINE } from '../../utils/url.ts'
import type { View } from '../../view/mod.ts'

export default function serviceWorker(_file: Page, { site }: View): string {
  // Defaults
  const assets = [...site.assets].map(({ url }) => url!).filter((url) => /\.(css|js)$/.test(url) && url !== SERVICE_WORKER)
  const images = [site.favicon, site.logo].flatMap((image) => (image ? site.local(image.value) : []))
  const urls = [...new Set(['/', OFFLINE, ...assets, ...images, '/pagefind/pagefind-component-ui.css', '/pagefind/pagefind-component-ui.js'])].filter((url) => url.startsWith('/'))

  // Template
  return `const CACHE = ${JSON.stringify(site.url)}
const OFFLINE = ${JSON.stringify(OFFLINE)}
const URLS = ${JSON.stringify(urls, null, 2)}

/* Files are the same whatever the query, such as the time that Pagefind adds */
const keyOf = (url) => new URL(url, location.origin).pathname

/* A browser can't show a page from a copy that was redirected */
async function save(key, response) {
  const cache = await caches.open(CACHE)
  if (response.status === 200 && !response.redirected) await cache.put(key, response)
  else if (response.status === 404 || response.status === 410) await cache.delete(key, { ignoreVary: true })
}

const saved = async (key) => (await caches.open(CACHE)).match(key, { ignoreVary: true })

async function install() {
  const open = await clients.matchAll({ type: 'window', includeUncontrolled: true })
  const keys = new Set([...URLS, ...open.map(({ url }) => keyOf(url))])
  /* One that fails is saved when it is next opened */
  await Promise.allSettled([...keys].map(async (key) => save(key, await fetch(key, { headers: { Accept: 'text/html, */*;q=0.1' } }))))
  await skipWaiting()
}

async function respond(event) {
  const { request } = event
  const key = keyOf(request.url)
  try {
    const response = await fetch(request)
    event.waitUntil(save(key, response.clone()).catch(() => {}))
    return response
  } catch (error) {
    const copy = await saved(key) ?? (request.mode === 'navigate' ? await saved(OFFLINE) : undefined)
    if (copy) return copy
    throw error
  }
}

addEventListener('install', (event) => event.waitUntil(install()))
addEventListener('activate', (event) => event.waitUntil(clients.claim()))
addEventListener('fetch', (event) => {
  const { headers, method, url } = event.request
  /* Nor a stream of events, which has no end */
  if (method === 'GET' && new URL(url).origin === location.origin && headers.get('Accept') !== 'text/event-stream') event.respondWith(respond(event))
})`
}
