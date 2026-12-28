import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { DataFactory } from 'n3'
import { loadSite, render, SiteError } from '../src/mod.ts'
import { pagesBy } from '../src/default/template/authors.ts'
import { versionsOf } from '../src/site/mod.ts'
import { folderWith, siteWith } from './fixture.ts'

const page = (frontMatter: string, body = '') => `---\ntitle: One\n${frontMatter}\n---\n\n${body}\n`

const version = (number: string, more = '') => page(`versionOf: one\nversionNumber: "${number}"\nauthor: ada\ndateIssued: 2026-01-01\n${more}`, `Text of ${number}.`)

/* An article with versions before it, whose files are in no order */
const FILES = {
  'page/one.md': page('versionNumber: "1.10"\nauthor: ada\ndateIssued: 2026-01-01\ndateModified: 2026-01-05', 'Text of 1.10.'),
  'page/one-a.md': version('1.2'),
  'page/one-b.md': version('1.9', 'dateModified: 2026-01-04'),
}

const problems = async (t: TestContext, files: Record<string, string>): Promise<string[]> => {
  const folder = await folderWith(t, files)
  return loadSite(folder).then(() => [], (error) => {
    assert.ok(error instanceof SiteError, String(error))
    return error.message.split('\n').slice(1).map((line) => line.replace(/^- /, '')).sort()
  })
}

const urlsOf = async (t: TestContext, files: Record<string, string>, url = '/one') => {
  const { site } = await siteWith(t, files)
  return versionsOf(site.page(url)!).map((one) => site.local(one.value))
}

test('publishes earlier versions at the address of the page and their number, in the order of their numbers', async (t) => {
  assert.deepEqual(await urlsOf(t, FILES), ['/one', '/one/1.9', '/one/1.2'])
  assert.deepEqual(await urlsOf(t, FILES, '/one/1.2'), ['/one', '/one/1.9', '/one/1.2'])
  const files = render(await siteWith(t, FILES))
  assert.match(files.get('one/1.9.html')!, /Text of 1\.9\./)
  assert.match(files.get('one.html')!, /Text of 1\.10\./)
  /* The homepage has versions too, and one can have an address of its own */
  const home = { 'page/index.md': page('type: Page\nurl: /\nversionNumber: "2"'), 'page/old.md': page('type: Page\nversionOf: /\nversionNumber: "1"') }
  assert.deepEqual(await urlsOf(t, home, '/'), ['/', '/1'])
  assert.deepEqual(await urlsOf(t, { ...FILES, 'page/one-b.md': version('1.9', 'url: /old') }), ['/one', '/old', '/one/1.2'])
})

test('has those elsewhere, or that priorVersion names, in the order that it has them in', async (t) => {
  const elsewhere = 'priorVersion: { versionNumber: "0.9", url: https://example.com/one }'
  const history = ['/one', '/one/1.9', '/one/1.2', 'https://example.com/one']
  assert.deepEqual(await urlsOf(t, { ...FILES, 'page/one.md': page(`versionNumber: "1.10"\n${elsewhere}`) }), history)
  /* As copies of the page still name them */
  assert.deepEqual(await urlsOf(t, { ...FILES, 'page/one-a.md': version('1.2', elsewhere), 'page/one-b.md': version('1.9', elsewhere) }), history)
  assert.deepEqual(await urlsOf(t, { ...FILES, 'page/one.md': page('versionNumber: "1.10"\npriorVersion: [/one/1.2, /one/1.9]') }), ['/one', '/one/1.2', '/one/1.9'])
  /* Each naming the one before it */
  const chain = { 'page/one.md': page('versionNumber: "3"\npriorVersion: /two'), 'page/two.md': page('versionNumber: "2"\npriorVersion: /help'), 'page/help.md': page('versionNumber: "1"') }
  for (const url of ['/one', '/two', '/help']) assert.deepEqual(await urlsOf(t, chain, url), ['/one', '/two', '/help'], url)
})

test('lists earlier versions only with the page that they are versions of', async (t) => {
  const site = await siteWith(t, { ...FILES, 'site.yml': 'url: https://example.org\npageDefaults: { override: { targetClass: Article, inFeed: true } }\n' })
  const files = render(site)
  for (const name of ['articles.html', 'authors.html', 'index.html', 'feed.xml', 'sitemap.xml']) assert.ok(!files.get(name)!.includes('/one/1.'), name)
  assert.deepEqual(pagesBy(site.site.author('ada')!, site.site).written.map(({ url }) => url), ['/one'])
  assert.match(files.get('one.html')!, /<article data-pagefind-body/)
  assert.doesNotMatch(files.get('one/1.9.html')!, /<article data-pagefind-body/)
  /* Unless it says so itself */
  assert.ok(render(await siteWith(t, { ...FILES, 'page/one-b.md': version('1.9', 'inSitemap: true') })).get('sitemap.xml')!.includes('/one/1.9'))
})

test('links to a collection on the page that shows it, rather than an earlier version of that page', async (t) => {
  const shown = (more: string) => `---\ntype: CollectionPage\ntitle: Shown\ncollection: article\n${more}\n---\n`
  const files = render(await siteWith(t, {
    'page/a.md': shown('versionOf: articles\nversionNumber: "1"'),
    'page/b.md': shown('url: /articles\nversionNumber: "2"'),
    'page/one.md': page('tag: Ink'),
  }))
  assert.ok(files.has('articles/1.html'))
  assert.match(files.get('one.html')!, /href="\/articles\?tag=Ink"/)
  /* Nor does a version replace the default page, which still needs a number */
  const byDefault = render(await siteWith(t, { 'page/a.md': shown('versionOf: articles\nversionNumber: "1"'), 'site.yml': 'url: https://example.org\npageDefaults: { override: { targetNode: /articles, versionNumber: "2" } }\n' }))
  assert.ok(byDefault.has('articles.html') && byDefault.has('articles/1.html'))
})

test('says which version a page is, and leads to the others', async (t) => {
  const files = render(await siteWith(t, FILES))
  const [current, earlier] = ['one', 'one/1.9'].map((name) => files.get(`${name}.html`)!.replace(/>\s+</g, '><'))
  for (const part of [
    '<title>One, version 1.9 - Test site</title>',
    '<link rel="canonical" href="https://example.org/one">',
    '<li><a href="/one">One</a><span class="separator" aria-hidden="true">/</span></li><li><span aria-current="page">Version 1.9</span></li>',
    'This is version 1.9 of this page. See the <a href="/one" rel="latest-version">current version, 1.10</a>.',
    '<dt>Prior versions</dt><dd><a href="/one/1.2" data-pagefind-filter="priorVersion">1.2</a></dd>',
    '<ul><li><a href="/one">1.10</a>, current version, <time datetime="2026-01-05">5 January 2026</time></li><li><span aria-current="page">1.9</span>, <time datetime="2026-01-04">4 January 2026</time></li><li><a href="/one/1.2">1.2</a>, <time datetime="2026-01-01">1 January 2026</time></li></ul>',
  ]) assert.ok(earlier!.includes(part), `${part}\n${earlier}`)
  assert.ok(current!.includes('<li><span aria-current="page">1.10</span>, current version, '))
  assert.doesNotMatch(current!, /This is version/)
  assert.doesNotMatch(files.get('two.html')!, /page-versions/)
})

test('describes the versions in RDF, and in Markdown', async (t) => {
  const site = await siteWith(t, { ...FILES, 'site.yml': 'url: https://example.org\npageDefaults: { format: [html, md] }\n' })
  const values = (subject: string, term: string) => site.site.dataset.match(DataFactory.namedNode(`https://example.org${subject}`), DataFactory.namedNode(`https://ns.rdf.link/resource/${term}`))
  const objects = (subject: string, term: string) => [...values(subject, term)].map(({ object }) => object.value.replace('https://example.org', '')).sort()
  assert.deepEqual(objects('/one', 'version'), ['/one/1.10', '/one/1.2', '/one/1.9'])
  assert.deepEqual(['/one/1.10', '/one/1.9', '/one/1.2', '/one'].map((one) => objects(one, 'priorVersion')), [['/one/1.2', '/one/1.9'], ['/one/1.2'], [], []])
  assert.deepEqual(['/one/1.10', '/one/1.9', '/one/1.2'].map((one) => objects(one, 'versionOf')), [['/one'], ['/one'], ['/one']])
  assert.match(render(site).get('one.md')!, /\npriorVersion:\n  - versionNumber: "1\.9"\n    url: \/one\/1\.9\n  - versionNumber: "1\.2"\n    url: \/one\/1\.2\n---\n/)
})

test('leaves out the versions of a page that is left out, and one that is itself', async (t) => {
  const { site, unpublished } = await siteWith(t, { ...FILES, 'page/one.md': page('versionNumber: "1.10"\npublished: false') })
  assert.deepEqual(unpublished.map(({ url, reason }) => [url, reason]), [['/one', 'published is false'], ...['/one/1.2', '/one/1.9'].map((url) => [url, 'one, which it is a version of, is left out'])])
  assert.equal(site.page('/one/1.9'), undefined)
  assert.deepEqual(await urlsOf(t, { ...FILES, 'page/one-b.md': version('1.9', 'published: false') }), ['/one', '/one/1.2'])
})

test('finds mistakes in versions', async (t) => {
  assert.deepEqual(await problems(t, FILES), [])
  assert.deepEqual(await problems(t, { ...FILES, 'page/one-a.md': version('1.10') }), ['page/one-a.md: versionNumber is 1.10, which is that of /one, the current version'])
  assert.deepEqual(await problems(t, { ...FILES, 'page/one-a.md': version('1.9') }), ['page/one-b.md has the address of page/one-a.md: https://example.org/one/1.9'])
  assert.deepEqual(await problems(t, { ...FILES, 'page/one-a.md': page('versionOf: one') }), ['page/one-a.md: versionNumber is missing: it says which version of /one this is'])
  assert.deepEqual(await problems(t, { 'page/one-a.md': version('1.2') }), ['page/one.md: versionNumber is missing, as page/one-a.md is a version of it'])
  assert.deepEqual(await problems(t, { 'page/one-a.md': page('versionOf: none\nversionNumber: "1"') }), ['page/one-a.md: versionOf names none, which is not a page on this site'])
  assert.deepEqual(await problems(t, { ...FILES, 'page/one-a.md': page('versionOf: /one/1.9\nversionNumber: "1.2"') }), ['page/one-a.md: versionOf names /one/1.9, which is a version of one itself'])
  for (const number of ['1.0 beta', '1.x', '1/2']) {
    assert.deepEqual(await problems(t, { ...FILES, 'page/one-a.md': version(number) }), [`page/one-a.md: versionNumber can't be the end of its address, /one/${encodeURIComponent(number)}: give it a url`])
    assert.deepEqual(await problems(t, { ...FILES, 'page/one-a.md': version(number, 'url: /old') }), [], number)
  }
  assert.deepEqual(await problems(t, { 'page/one.md': page('priorVersion: /two'), 'page/two.md': page('priorVersion: /one') }), [
    'page/one.md: is a priorVersion of /two, which is a version of it too',
    'page/two.md: is a priorVersion of /one, which is a version of it too',
  ])
  assert.deepEqual(await problems(t, { 'page/one.md': page('versionOf: one\nurl: /one\nversionNumber: "1"') }), ['page/one.md: versionOf names one, which has the same address: remove its url, or give it another'])
  /* A copy that still has the url of the page */
  assert.deepEqual(await problems(t, { ...FILES, 'page/one-a.md': version('1.2', 'url: /one') }), [
    'page/one-a.md: versionOf names one, which has the same address: remove its url, or give it another',
    'page/one.md has the address of page/one-a.md: https://example.org/one',
  ])
})
