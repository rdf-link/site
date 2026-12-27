/* The types of what is written, worked out from the shapes: checked by tsc, as each line
   with a mistake has to be one */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { IAuthorEntry, IContribution, IFrontMatter } from '../src/mod.ts'

test('has types that the shapes say', () => {
  const authors: IAuthorEntry[] = [
    { authorName: 'Ada', authorLink: ['example', '/one'], authorPicture: null },
    // @ts-expect-error authorName is required
    { authorBio: 'Nameless' },
    // @ts-expect-error there is one picture at most
    { authorName: 'Ada', authorPicture: ['/a.png', '/b.png'] },
    // @ts-expect-error authorOf is worked out
    { authorName: 'Ada', authorOf: '/one' },
  ]
  const contribution: IContribution = { author: 'ada', description: 'Review' }
  const pages: IFrontMatter[] = [
    { title: { en: 'One', fr: 'Un' }, contribution, status: 'Draft', pageSize: 5, inFeed: true, priorVersion: ['/two', { url: '/one', version: '1.0' }] },
    // @ts-expect-error status is one of a list
    { status: 'Lost' },
    // @ts-expect-error pageSize is a number
    { pageSize: '5' },
  ]
  assert.deepEqual([authors.length, pages.length], [4, 3])
})
