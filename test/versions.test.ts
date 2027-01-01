import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { DataFactory } from 'n3'
import { loadSite, render, SiteError } from '../src/mod.ts'
import { pagesBy } from '../src/default/template/authors.ts'
import { versionsOf } from '../src/site/mod.ts'
import { diffText } from '../src/utils/diff.ts'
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
    'This is version 1.9 of this page. See the <a href="/one" rel="latest-version">current version, 1.10</a>, or <a href="/one/changelog">what changed</a>.',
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
  const { site, unpublished } = await siteWith(t, { ...FILES, 'page/one.md': page('versionNumber: "1.10"\nisPublished: false') })
  assert.deepEqual(unpublished.map(({ url, reason }) => [url, reason]), [['/one', 'isPublished is false'], ...['/one/1.2', '/one/1.9'].map((url) => [url, 'one, which it is a version of, is left out'])])
  assert.equal(site.page('/one/1.9'), undefined)
  assert.deepEqual(await urlsOf(t, { ...FILES, 'page/one-b.md': version('1.9', 'isPublished: false') }), ['/one', '/one/1.2'])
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

/* Each row as a line, with a sign for its kind, and its changed words in brackets */
const shown = (before: string, after: string) => diffText(before, after).map((row) => {
  if (!row) return '...'
  const sign = { same: ' ', removed: '-', added: '+', changed: '~' }[row.kind]
  return sign + row.parts.map(({ kind, text }) => (row.kind !== 'changed' || kind === 'same' ? text : `[${kind === 'added' ? '+' : '-'}${text}]`)).join('')
})

test('finds the lines that differ, by their words, with those around them', () => {
  assert.deepEqual(shown('a\n\nb', 'a\nb\n'), [])
  assert.deepEqual(shown('', 'a\nb'), ['+a', '+b'])
  assert.deepEqual(shown('a\nb', ''), ['-a', '-b'])
  assert.deepEqual(shown('1\n2\n3\n4\n5\n6\n7\n8\n9', '1\n2\n3\n4\n6\n7\n8\n9'), ['...', ' 3', ' 4', '-5', ' 6', ' 7', '...'])
  assert.deepEqual(shown('One old line here.\nGone', 'New\nOne new line here.'), ['+New', '~One [-old][+new] line here.', '-Gone'])
  /* Whatever it shows, the parts of each text are all there, in order */
  const [before, after] = ['a b c\nd e\nf g h i\nz', 'd e x\nf g i\na b c\nq']
  const kept = (without: string) => diffText(before, after).flatMap((row) => (row!.kind === without ? [] : [row!.parts.filter(({ kind }) => kind !== without).map(({ text }) => text).join('')])).join('\n')
  assert.deepEqual([kept('added'), kept('removed')], [before, after])
})

const CHANGELOG = {
  'page/one.md': `---\ntitle: One\nversionNumber: "1.2"\nversionNotes: "Says *more*, as [][/two] does"\nbreadcrumb: /articles\n---\n\nA <new> text.\n\nKept.\n`,
  'page/one-a.md': '---\ntitle: One\nversionOf: one\nversionNumber: "1.1"\n---\n\nA text.\n\nKept.\n',
  'page/one-b.md': '---\ntitle: One\nversionOf: one\nversionNumber: "1.0"\nversionNotes: The first\n---\n\nA text.\n\nKept.\n',
}

test('has a changelog for a page with versions, with their notes, and how each differs from the one before', async (t) => {
  const site = await siteWith(t, CHANGELOG)
  const files = render(site)
  const changelog = files.get('one/changelog.html')!.replace(/>\s+</g, '><')
  for (const part of [
    '<h1>One: changelog</h1>',
    '<li><a href="/articles">Articles</a><span class="separator" aria-hidden="true">/</span></li><li><a href="/one">One</a>',
    '<h2 id="version-1.2"><a href="/one">Version 1.2</a></h2><p class="byline">Current version</p><p>Says <em>more</em>, as <a href="/two">Two</a> does</p>',
    '<summary>Differences from version 1.1</summary><div class="diff"><div class="changed">A <ins>&lt;new&gt; </ins>text.</div><div class="same">Kept.</div></div>',
    '<h2 id="version-1.1"><a href="/one/1.1">Version 1.1</a></h2><p>The text is the same as in version 1.0.</p>',
    '<h2 id="version-1.0"><a href="/one/1.0">Version 1.0</a></h2><p>The first</p></section>',
  ]) assert.ok(changelog.includes(part), `${part}\n${changelog}`)
  for (const name of ['one', 'one/1.1', 'one/1.0']) assert.match(files.get(`${name}.html`)!, /<dt>Changes<\/dt><dd><a href="\/one\/changelog">One: changelog<\/a>/, name)
  for (const name of ['articles.html', 'feed.xml', 'sitemap.xml', 'index.html']) assert.ok(!files.get(name)!.includes('/changelog'), name)
  assert.ok(!files.has('two/changelog.html'))

  const notes = (subject: string) => [...site.site.dataset.match(DataFactory.namedNode(`https://example.org${subject}`), DataFactory.namedNode('http://www.w3.org/ns/adms#versionNotes'))].map(({ object }) => object.value)
  assert.deepEqual(['/one/1.2', '/one/1.1', '/one/1.0'].map(notes), [['Says *more*, as [][/two] does'], [], ['The first']])
})

test('has the changelog of the site instead, or none, when a page says so', async (t) => {
  const withOne = async (more: string, files = {}) => render(await siteWith(t, { ...CHANGELOG, 'page/one.md': CHANGELOG['page/one.md'].replace('title: One\n', `title: One\n${more}`), ...files }))
  const none = await withOne('changelog:\n')
  assert.ok(!none.has('one/changelog.html'))
  assert.doesNotMatch(none.get('one/1.1.html')!, /\/changelog|what changed/)
  const other = await withOne('changelog: /help\n')
  assert.ok(!other.has('one/changelog.html'))
  assert.match(other.get('one.html')!, /<dt>Changes<\/dt><dd><a href="\/help">Help<\/a>/)
  /* One at its address, which can have the same template after its own text */
  const own = await withOne('', { 'page/changes.md': '---\ntype: Page\ntitle: News\nurl: /one/changelog\ntemplate: changelog\n---\n\nHello.\n' })
  assert.match(own.get('one/changelog.html')!, /<h1>News<\/h1>\s*<p>Hello\.<\/p>\s*<section class="version">/)
  await assert.rejects(async () => render(await siteWith(t, { 'page/a.md': '---\ntitle: A\ntemplate: changelog\n---\n' })), /page\/a\.md: has the template changelog, but is not the changelog of a page/)
})

test('has titles and notes in several languages, and those of versions elsewhere, in a changelog', async (t) => {
  const files = render(await siteWith(t, {
    'page/one.md': '---\ntitle: { en: One, fr: Un }\nlanguage: fr\nversionNumber: "2"\nversionNotes: { en: Better, fr: Mieux }\npriorVersion: { versionNumber: "0", url: https://example.com/one, versionNotes: Elsewhere }\n---\n\nB\n',
    'page/old.md': '---\ntitle: One\nversionOf: one\nversionNumber: "1"\n---\n\nA\n',
  }))
  const changelog = files.get('one/changelog.html')!
  for (const part of ['<html lang="fr">', '<h1>Un: changelog</h1>', '<p>Mieux</p>', '<a href="https://example.com/one">Version 0</a>', '<p>Elsewhere</p>']) assert.ok(changelog.includes(part), `${part}\n${changelog}`)
  assert.equal(changelog.match(/<details>/g)?.length, 1)
})
