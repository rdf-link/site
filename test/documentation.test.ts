import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { loadSite, render } from '../src/mod.ts'

const CONFIG = path.join(import.meta.dirname, '..', 'config')

test('has the documentation as a series, which the footer leads to', async () => {
  const files = render(await loadSite(CONFIG))
  const home = files.get('index.html')!
  assert.match(home.slice(home.indexOf('<footer')), /href="\/documentation"/)
  assert.match(files.get('configuration.html')!, /id="page-series-guide"/)
})

test('has links in the documentation that lead to a page, and a section, that there is', async () => {
  const files = render(await loadSite(CONFIG))
  const broken = [...files].filter(([name]) => name.endsWith('.html')).flatMap(([name, content]) =>
    [...content.slice(content.indexOf('<main')).matchAll(/href="((?:\/[\w/-]*)?)(#[\w-]+)?"/g)].flatMap(([, url = '', anchor = '']) => {
      const target = files.get(url === '/' ? 'index.html' : url ? `${url.slice(1)}.html` : name)
      return target && (!anchor || target.includes(`id="${anchor.slice(1)}"`)) ? [] : [`${name}: ${url}${anchor}`]
    }))
  assert.deepEqual(broken, [])
})
