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
  assert.equal(site.page('/articles')?.type, 'CollectionPage')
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
  assert.deepEqual(site.reference('/one'), { title: 'One', url: '/one' })
  assert.equal(site.reference('example')?.url, 'https://example.com/')
  assert.equal(site.reference('#body')?.title, 'Back to top')
  assert.equal(site.reference('/missing'), undefined)
  assert.equal(site.reference('missing'), undefined)
})

test('has the links that every site has, which the site can change, remove or add to', async (t) => {
  const config = (properties: string) => `---\ntitle: Test site\nurl: https://example.org\n${properties}\n---\n`
  const site = await siteWith(t, {
    'config.md': config('repository: https://github.com/example/site\nfeed: { url: /blog/atom.xml, title: News }'),
    'data/link.yml': 'one:\n  url: /one\n  icon: /one.svg\nauthors:\n  title: People\ntop:\nexample:\n  title: Example\n  url: https://example.com/\n  tag: [A, B]\n  dateReferenced: 2026-01-01\n',
  })
  assert.deepEqual(Object.keys(site.links).sort(), ['articles', 'authors', 'bookmarks', 'example', 'feed', 'home', 'mit-license', 'one', 'series', 'source-code'])
  assert.deepEqual(site.reference('/one'), { title: 'One', url: '/one', icon: '/one.svg' })
  assert.deepEqual(site.reference('authors'), { title: 'People', url: '/authors', icon: '/icon/author.svg#root' })
  assert.equal(site.reference('/authors'), site.reference('authors'))
  assert.deepEqual(site.reference('feed'), { title: 'News', url: '/blog/atom.xml', icon: '/icon/rss.svg#root' })
  assert.equal(site.reference('source-code')?.title, 'Source code on GitHub')
  assert.deepEqual(site.reference('example'), { title: 'Example', url: 'https://example.com/', tag: ['A', 'B'], dateReferenced: '2026-01-01' })
  assert.equal(site.reference('#body'), undefined)

  const without = await siteWith(t, { 'config.md': config('feed:'), 'page/index.md': '---\ntype: Page\ntitle: Welcome\nurl: /\n---\n' })
  assert.equal(without.reference('/')?.title, 'Home')
  assert.equal(without.reference('feed'), undefined)
  assert.equal(without.reference('source-code'), undefined)
})

test('has the files of its asset folder, each with the format of its extension', async (t) => {
  const { assets } = await siteWith(t, { 'asset/CNAME': '', 'asset/.DS_Store': '', 'asset/img/My photo.JPG': '' })
  const formats = Object.fromEntries(assets.map(({ url, format }) => [url, format?.mediaType]))
  assert.equal(formats['/img/My%20photo.JPG'], 'image/jpeg')
  assert.equal(formats['/a.svg'], 'image/svg+xml')
  assert.ok('/CNAME' in formats && formats['/CNAME'] === undefined)
  assert.ok(!('/.DS_Store' in formats))
})

test('finds the series of a page', async (t) => {
  const site = await siteWith(t, { 'data/page-series.yml': series('/two', '/one') })
  assert.deepEqual(site.seriesOf(site.page('/one')!).map(({ id, position }) => [id, position]), [['examples', 2]])
  assert.deepEqual(site.seriesOf(site.page('/help')!), [])

  const several = await siteWith(t, { 'data/page-series.yml': `${series('/two', '/one')}basics:\n  title: Basics\n  page: /one\n` })
  assert.deepEqual(several.seriesOf(several.page('/one')!).map(({ id, position }) => [id, position]), [['examples', 2], ['basics', 1]])
})

test('stops on series it cannot show', async (t) => {
  const load = (content: string) => siteWith(t, { 'data/page-series.yml': content })
  await assert.rejects(load(series('/missing')), /examples: page names \/missing, which is not a page/)
  await assert.rejects(load(series('/one', '/one')), /examples lists \/one more than once/)
  await assert.rejects(load('examples:\n  page: [/one]\n'), /examples: title is missing/)
  await assert.rejects(load('My series:\n  title: Mine\n'), /lowercase letters/)
})

test('has pages without a type as articles, with their defaults', async (t) => {
  const site = await siteWith(t, { 'page/one.md': '---\ntitle: One\n---\n', 'page/two.md': '---\ntitle: Two\ntype:\n---\n' })
  assert.deepEqual(site.articles.map(({ url, type, outlineMinLevel }) => [url, type, outlineMinLevel]), [['/one', 'Article', 2], ['/two', 'Article', 2]])
})

test('stops on two pages with one address, and a page without front matter', async (t) => {
  await assert.rejects(siteWith(t, { 'page/one.md': '---\ntype: Article\ntitle: One\nurl: /two\n---\n' }), /Two pages have the address \/two/)
  await assert.rejects(siteWith(t, { 'page/one.md': 'Text' }), /one\.md has no front matter/)
})

test('has a page for articles, authors and series, which the site can replace or remove', async (t) => {
  const pages = async (files: Record<string, string>) => (await siteWith(t, files)).pages
    .filter(({ type, url }) => type === 'CollectionPage' && url !== '/feed.xml').map(({ url, title, collection }) => [url, title, collection])
  assert.deepEqual(await pages({}), [['/articles', 'Articles', 'article'], ['/authors', 'Authors', 'author'], ['/series', 'Series', 'page-series']])
  const own = (more = '') => ({ 'page/writing.md': `---\ntype: CollectionPage\ntitle: Writing\ncollection: article\n${more}---\n` })
  assert.deepEqual(await pages({ ...own(), 'data/collection.yml': 'author:\n' }), [['/series', 'Series', 'page-series'], ['/writing', 'Writing', 'article']])
  assert.deepEqual(await pages(own('published: false\n')), [['/authors', 'Authors', 'author'], ['/series', 'Series', 'page-series']])
})

test('has the collections of every site, its own, and its series', async (t) => {
  const site = await siteWith(t, { 'data/collection.yml': 'article: { title: Writing }\nevent: { title: Events, memberType: https://schema.org/Event }\n', 'data/event.yml': 'launch: { title: Launch }\n', 'data/page-series.yml': series('/two') })
  assert.deepEqual(site.collection('article'), { id: 'article', url: '/articles', title: 'Writing', memberType: 'Article' })
  assert.deepEqual(site.collection('event'), { id: 'event', url: undefined, title: 'Events', memberType: 'https://schema.org/Event', entries: [{ title: 'Launch' }] })
  assert.equal(site.collection('examples')?.url, '/series#examples')
  assert.equal(site.collection('missing'), undefined)
})

test('finds what each author is the author of: pages, and contributions to them', async (t) => {
  const site = await siteWith(t, {
    'config.md': '---\ntitle: Test site\nurl: https://example.org\ndefaults: { author: ada, pageType: Page }\n---\n',
    'data/author.yml': 'ada: { authorName: Ada }\nbob: { authorName: Bob }\neve: { authorName: Eve }\n',
    'page/one.md': '---\ntitle: One\nauthor: [ada, eve]\ndateIssued: 2026-01-01\ncontribution: [{ author: bob, description: Review }, { author: bob, description: Translation }]\n---\n',
    'page/two.md': '---\ntitle: Two\nauthor: bob\npublished: false\n---\n',
    'page/help.md': '---\ntype: Documentation\ntitle: Help\nauthor: bob\n---\n',
  })
  const authorOf = (id: string) => site.findAuthor(id)?.authorOf.map(({ page, contribution }) => [page.url, contribution?.description])
  /* Not the feed, nor the bookmarks and 404 pages, which take the default author */
  assert.deepEqual(authorOf('ada'), [['/one', undefined], ['/', undefined]])
  assert.deepEqual(authorOf('eve'), [['/one', undefined]])
  assert.deepEqual(authorOf('bob'), [['/one', 'Review'], ['/one', 'Translation'], ['/help', undefined]])
})
