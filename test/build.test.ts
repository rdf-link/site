import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { build } from '../src/mod.ts'
import { folderWith } from './fixture.ts'

test('indexes the pages for search by their address, rather than that of their file', async (t) => {
  t.mock.method(console, 'log', () => {})
  const source = await folderWith(t)
  const output = path.join(source, 'public')
  await build({ source, output })
  const folder = path.join(output, 'pagefind/fragment')
  const urls = await Promise.all((await readdir(folder)).map(async (name) => /"url":"([^"]*)"/.exec(gunzipSync(await readFile(path.join(folder, name))).toString())?.[1]))
  assert.ok(urls.includes('/one'))
  assert.deepEqual(urls.filter((url) => url?.endsWith('.html') || url === '/404'), [])
})
