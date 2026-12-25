import assert from 'node:assert/strict'
import { test } from 'node:test'
import { absoluteUrl } from '../src/utils/url.ts'

test('gives the full address of one on the site', () => {
  const site = 'https://example.org'
  assert.equal(absoluteUrl(site, '/one'), 'https://example.org/one')
  assert.equal(absoluteUrl(site, 'https://example.com/'), 'https://example.com/')
  assert.equal(absoluteUrl(site, undefined), undefined)
  assert.equal(absoluteUrl(site, null), undefined)
})
