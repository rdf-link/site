import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatDate, formatDay, timestamp, withTime } from '../src/utils/date.ts'

test('shows the day as written, whatever its offset', () => {
  assert.equal(formatDay('2026-12-01'), '1 December 2026')
  assert.equal(formatDay('2026-12-31T23:30:00-05:00'), '31 December 2026')
})

test('shows the time in its own offset, when there is one', () => {
  assert.equal(formatDate('2026-12-01'), '1 December 2026')
  assert.equal(formatDate('2026-12-01T09:05:30.5Z'), '1 December 2026, 09:05 +00:00')
  assert.equal(formatDate('2026-12-31T23:30:00-05:00'), '31 December 2026, 23:30 -05:00')
})

test('adds a time only to dates without one', () => {
  assert.equal(withTime('2026-12-21'), '2026-12-21T00:00:00Z')
  assert.equal(withTime('2026-12-21T16:30:00Z'), '2026-12-21T16:30:00Z')
})

test('compares dates with and without times', () => {
  assert.ok(timestamp('2026-12-21') < timestamp('2026-12-21T00:00:01Z'))
  assert.equal(timestamp('2026-12-21T01:00:00+01:00'), timestamp('2026-12-21'))
})
