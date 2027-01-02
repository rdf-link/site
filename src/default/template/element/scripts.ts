/* The scripts of every page: those of the site, and that of its search window, which Pagefind makes. Then
   those of its type, and its own, in alphabetical order. They are modules, which load what they need themselves. Last, what
   starts the service worker, in browsers that have them, and only over HTTPS, or on localhost. */
import { html } from '../../../utils/markup.ts'
import { hasAsset, SERVICE_WORKER } from '../../../site/mod.ts'
import type { View } from '../../../view/mod.ts'

export default function scripts({ page, site, types }: View) {
  // Defaults
  const urls = [
    ...[...site.scripts].map(({ value }) => site.local(value)),
    '/pagefind/pagefind-component-ui.js',
    ...types.of(page)?.scripts ?? [],
    ...[...page.scripts].map(({ value }) => site.local(value)).sort(),
  ]

  // Template
  return [
    ...urls.map((url) => html`<script src="${url}" type="module"></script>`),
    hasAsset(site, SERVICE_WORKER) && html`<script>navigator.serviceWorker?.register('${SERVICE_WORKER}')</script>`,
  ]
}
