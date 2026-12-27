import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paginate } from '../src/utils/pagination.ts'

test('gives the items of a page', () => {
  assert.deepEqual(paginate(5, 2), { page: 1, pageCount: 3, start: 0, end: 2 })
  assert.deepEqual(paginate(5, 2, '3'), { page: 3, pageCount: 3, start: 4, end: 5 })
  assert.equal(paginate(4, 2).pageCount, 2)
})

test('gives the nearest page to one that is not there', () => {
  for (const wanted of [null, '', '0', '-1', '1.5', 'two']) assert.equal(paginate(5, 2, wanted).page, 1, String(wanted))
  assert.equal(paginate(5, 2, '99').page, 3)
  assert.deepEqual(paginate(0, 2, '2'), { page: 1, pageCount: 1, start: 0, end: 0 })
})

test('has everything on one page without a page size', () => {
  for (const size of [undefined, null, 0]) assert.deepEqual(paginate(5, size, '2'), { page: 1, pageCount: 1, start: 0, end: 5 })
})
