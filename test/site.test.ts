import assert from 'node:assert/strict'
import { test } from 'node:test'
import { siteWith } from './fixture.ts'

const series = (...pages: string[]) => `examples:\n  title: Examples\n  page: [${pages.join(', ')}]\n`

test('gives pages the defaults of their type', async (t) => {
  const site = await siteWith(t)
  const { type, language, inFeed, outlineMinLevel } = site.page('/one')!
  assert.deepEqual({ type, language, inFeed, outlineMinLevel }, { type: 'Article', language: 'en-GB', inFeed: true, outlineMinLevel: 2 })
  assert.equal(site.page('/help')?.type, 'Documentation')
  assert.equal(site.page('/help')?.inFeed, false)
  assert.equal(site.page('/articles')?.type, 'Collection')
})

test('lets a page change its type, and turn a default off', async (t) => {
  const site = await siteWith(t, { 'page/one.md': '---\ntype: Page\ntitle: One\n---\n', 'page/two.md': '---\ntype: Article\ntitle: Two\noutlineMinLevel:\n---\n' })
  assert.equal(site.page('/one')?.inFeed, false)
  assert.equal(site.page('/two')?.outlineMinLevel, null)
})

test('lists articles newest first, then those without a date', async (t) => {
  const site = await siteWith(t, { 'page/a.md': '---\ntype: Article\ntitle: A\n---\n' })
  assert.deepEqual(site.articles.map(({ url }) => url), ['/two', '/one', '/a'])
})

test('finds what references name', async (t) => {
  const site = await siteWith(t)
  assert.deepEqual(site.reference('/one'), { title: 'One', url: '/one', icon: undefined })
  assert.equal(site.reference('example')?.url, 'https://example.com/')
  assert.equal(site.reference('#body')?.title, 'Back to top')
  assert.equal(site.reference('/missing'), undefined)
  assert.equal(site.reference('missing'), undefined)
})

test('has the icons of references from the data on internal and external pages', async (t) => {
  const site = await siteWith(t, {
    'data/page-internal.yml': 'one:\n  url: /one\n  icon: /one.svg\nfeed:\n  url: /feed.xml\n  icon: /feed.svg\n',
    'data/page-external.yml': 'example:\n  title: Example\n  url: https://example.com/\n  icon: /example.svg\n',
  })
  assert.deepEqual(site.reference('/one'), { title: 'One', url: '/one', icon: '/one.svg' })
  assert.deepEqual(['/feed.xml', 'example', '/two'].map((name) => site.reference(name)?.icon), ['/feed.svg', '/example.svg', undefined])
})

test('finds the series of a page', async (t) => {
  const site = await siteWith(t, { 'data/page-series.yml': series('/two', '/one') })
  assert.equal(site.seriesOf(site.page('/one')!)?.position, 2)
  assert.equal(site.seriesOf(site.page('/help')!), undefined)
})

test('stops on series it cannot show', async (t) => {
  const load = (content: string) => siteWith(t, { 'data/page-series.yml': content })
  await assert.rejects(load(series('/missing')), /examples: page names \/missing, which is not a page/)
  await assert.rejects(load(series('/one', '/one')), /already in a series/)
  await assert.rejects(load('examples:\n  page: [/one]\n'), /examples: title is missing/)
  await assert.rejects(load('My series:\n  title: Mine\n'), /lowercase letters/)
})

test('stops on a page without a type', async (t) => {
  await assert.rejects(siteWith(t, { 'page/one.md': '---\ntitle: One\n---\n' }), /page\/one\.md: type is missing/)
})

test('stops on two pages with one address, and a page without front matter', async (t) => {
  await assert.rejects(siteWith(t, { 'page/one.md': '---\ntype: Article\ntitle: One\nurl: /two\n---\n' }), /Two pages have the address \/two/)
  await assert.rejects(siteWith(t, { 'page/one.md': 'Text' }), /one\.md has no front matter/)
})

test('has a page for articles, authors and series, which the site can change, remove or add to', async (t) => {
  const collections = async (data: string) => (await siteWith(t, { 'data/page-collection.yml': data })).pages
    .filter(({ type, url }) => type === 'Collection' && url !== '/feed.xml').map(({ url, title, memberType }) => [url, title, memberType])
  assert.deepEqual(await collections(''), [['/articles', 'Articles', 'Article'], ['/authors', 'Authors', 'Author'], ['/series', 'Series', 'PageSeries']])
  assert.deepEqual(await collections('article: { title: Writing }\nauthor:\nothers: { title: Others, url: /others, memberType: Author }\n'),
    [['/articles', 'Writing', 'Article'], ['/series', 'Series', 'PageSeries'], ['/others', 'Others', 'Author']])
  await assert.rejects(collections('others: { title: Others }'), /others: url is missing\n.*others: memberType is missing/)
})
