import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extensionOf, fileUrl, pageUrl } from '../src/utils/url.ts'

test('gives the address of a page, by its address or its identifier, and of its files', () => {
  assert.deepEqual(['one', '/one', 'https://example.com/'].map(pageUrl), ['/one', '/one', 'https://example.com/'])
  assert.deepEqual(['/one', '/a/b.TTL', '/guide/1.1'].map(extensionOf), [undefined, 'ttl', undefined])
  assert.deepEqual([['/one', 'ttl'], ['/', 'html'], ['/feed.xml', 'xml']].map(([url, extension]) => fileUrl(url!, extension!)), ['/one.ttl', '/index.html', '/feed.xml'])
})
