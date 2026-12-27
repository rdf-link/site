import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CollectionPage, Page } from '@rdf-link/object/page'
import { render } from '../src/mod.ts'
import { siteWith } from './fixture.ts'

const series = (...pages: string[]) => `examples:\n  title: Examples\n  page: [${pages.join(', ')}]\n`

const config = (properties: string) => `title: Test site\nurl: https://example.org\n${properties}\n`

const titleOf = ({ title }: { title: Map<string, string> }) => [...title.values()][0]

test('gives pages the defaults of their type', async (t) => {
  const { site } = await siteWith(t)
  const one = site.page('/one')!
  assert.deepEqual([site.typeOf(one), one.languageTag, one.inFeed, one.outlineMinLevel], ['Article', 'en-GB', true, 2])
  const help = site.page('/help')!
  assert.deepEqual([site.typeOf(help), help.inFeed], ['Documentation', false])
  assert.equal(site.typeOf(site.page('/articles')!), 'CollectionPage')
})

test('has defaults for a page itself before those for its type, in any order', async (t) => {
  const { site } = await siteWith(t, { 'config.yml': config(`pageDefaults:
  status: Draft
  outlineMinLevel: 3
  override:
    - { targetNode: /one, status: Stable }
    - { targetClass: [Article, CollectionPage], status: Archived, outlineMinLevel: }`) })
  const of = (url: string) => { const page = site.page(url)!; return [page.status?.split('/').pop(), page.outlineMinLevel] }
  assert.deepEqual(['/one', '/two', '/articles', '/help'].map(of), [['Stable', undefined], ['Archived', undefined], ['Archived', undefined], ['Draft', 3]])
  /* A feed is a collection page */
  assert.equal(site.feed?.status?.split('/').pop(), 'Archived')
})

test('lets a page change its type, and turn a default off', async (t) => {
  const { site } = await siteWith(t, { 'page/one.md': '---\ntype: Page\ntitle: One\n---\n', 'page/two.md': '---\ntype: Article\ntitle: Two\noutlineMinLevel:\n---\n' })
  assert.equal(site.page('/one')?.inFeed, false)
  assert.equal(site.page('/two')?.outlineMinLevel, undefined)
})

test('lists articles newest first, then those without a date', async (t) => {
  const { site } = await siteWith(t, { 'page/a.md': '---\ntype: Article\ntitle: A\n---\n' })
  assert.deepEqual(site.articles.map(({ url }) => url), ['/two', '/one', '/a'])
})

test('has objects for all that a page refers to', async (t) => {
  const { site } = await siteWith(t, { 'page/one.md': '---\ntitle: One\nauthor: ada\nrelated: [example, /two, authors]\nparent: /help\ndateIssued: 2026-01-01\n---\n' })
  const one = site.page('/one')!
  assert.deepEqual([...one.authors].map(({ name }) => name), ['Ada'])
  assert.deepEqual([...one.related].map((item) => [titleOf(item), item.url]).sort(), [['Authors', '/authors'], ['Example', 'https://example.com/'], ['Two', '/two']])
  assert.deepEqual(one.parents?.map(titleOf), ['Help'])
  assert.deepEqual([one.dateIssued?.text, one.dateIssued?.hasTime], ['2026-01-01', false])
  assert.equal(site.page('/missing'), undefined)
})

test('has the links that every site has, which the site can change, remove or add to', async (t) => {
  const { site, written } = await siteWith(t, {
    'config.yml': config('repository: https://github.com/example/site\nfeed: { url: /blog/atom.xml, title: News }\nfooterNavigation: [/one, authors, example, source-code, feed, /help]'),
    'data/link.yml': 'one:\n  url: /one\n  icon: /one.svg\nauthors:\n  title: People\ntop:\nexample:\n  title: Example\n  url: https://example.com/\n  tag: [A, B]\n  dateReferenced: 2026-01-01\n',
  })
  assert.deepEqual(Object.keys(written.links).sort(), ['articles', 'authors', 'bookmarks', 'example', 'feed', 'home', 'mit-license', 'one', 'series', 'source-code'])
  assert.deepEqual(site.footerNavigation?.map((item) => [titleOf(item), item.url, item.icon && site.local(item.icon.value)]), [
    ['One', '/one', '/one.svg'],
    ['People', '/authors', '/icon/author.svg'],
    ['Example', 'https://example.com/', undefined],
    ['Source code on GitHub', 'https://github.com/example/site', '/icon/github.svg'],
    ['News', '/blog/atom.xml', '/icon/rss.svg'],
    /* A page without a link is itself */
    ['Help', '/help', undefined],
  ])
  const [example] = [...site.links].filter(({ url }) => url === 'https://example.com/')
  assert.deepEqual([[...example!.tags].map(({ string }) => string), example!.dateReferenced?.text], [['A', 'B'], '2026-01-01'])
  /* Only its own */
  assert.deepEqual([...site.links].map(({ url }) => url), ['/one', 'https://example.com/'])

  const without = await siteWith(t, { 'config.yml': config('feed:'), 'page/index.md': '---\ntype: Page\ntitle: Welcome\nurl: /\n---\n' })
  assert.deepEqual(['home', 'feed', 'source-code'].map((name) => name in without.written.links), [true, false, false])
  assert.equal(without.site.feed, undefined)
})

test('has the files of its asset folder, each with the format of its extension', async (t) => {
  const { site } = await siteWith(t, { 'asset/CNAME': '', 'asset/.DS_Store': '', 'asset/img/My photo.JPG': '' })
  const formats = Object.fromEntries([...site.assets].map(({ url, format }) => [url, format?.mediaType]))
  assert.equal(formats['/img/My%20photo.JPG'], 'image/jpeg')
  assert.equal(formats['/a.svg'], 'image/svg+xml')
  assert.ok('/CNAME' in formats && formats['/CNAME'] === undefined)
  assert.ok(!('/.DS_Store' in formats))
})

test('finds the series of a page', async (t) => {
  const partsOf = async (content: string, url: string) => {
    const { site } = await siteWith(t, { 'data/page-series.yml': content })
    return site.seriesOf(site.page(url)!).map(({ series: item, position }) => [site.nameOf(item), position])
  }
  assert.deepEqual(await partsOf(series('/two', '/one'), '/one'), [['examples', 2]])
  assert.deepEqual(await partsOf(series('/two', '/one'), '/help'), [])
  /* By their titles */
  assert.deepEqual(await partsOf(`${series('/two', '/one')}basics:\n  title: Basics\n  page: /one\n`, '/one'), [['basics', 1], ['examples', 2]])
})

test('stops on series it cannot show', async (t) => {
  const load = (content: string) => siteWith(t, { 'data/page-series.yml': content })
  await assert.rejects(load(series('/missing')), /examples: page names \/missing, which is not a page/)
  await assert.rejects(load(series('/one', '/one')), /examples lists \/one more than once/)
  await assert.rejects(load('examples:\n  page: [/one]\n'), /examples: title is missing/)
  await assert.rejects(load('My series:\n  title: Mine\n'), /lowercase letters/)
})

test('has pages without a type as articles, with their defaults', async (t) => {
  const { site } = await siteWith(t, { 'page/one.md': '---\ntitle: One\n---\n', 'page/two.md': '---\ntitle: Two\ntype:\n---\n' })
  assert.deepEqual(site.articles.map(({ url, outlineMinLevel }) => [url, outlineMinLevel]), [['/one', 2], ['/two', 2]])
})

test('stops on two pages with one address, and a page without front matter', async (t) => {
  await assert.rejects(siteWith(t, { 'page/one.md': '---\ntype: Article\ntitle: One\nurl: /two\n---\n' }), /Two pages have the address \/two/)
  await assert.rejects(siteWith(t, { 'page/one.md': 'Text' }), /one\.md has no front matter/)
})

test('stops on what only its RDF shows to be wrong, with what is', async (t) => {
  await assert.rejects(siteWith(t, {
    'page/one.md': '---\ntitle: One\ntranslation: { language: fr, url: /two }\n---\n',
    'page/two.md': '---\ntitle: Two\nlanguage: de\n---\n',
  }), /its shapes do not allow:\n- https:\/\/example\.org\/two: language: [^\n]+$/)
})

test('has a page for articles, authors and series, which the site can replace or remove', async (t) => {
  const pages = async (files: Record<string, string>) => {
    const { site } = await siteWith(t, files)
    return [...site.pages].filter((page) => site.typeOf(page) === 'CollectionPage')
      .map((page) => [page.url, titleOf(page), site.nameOf(site.item<CollectionPage>(page).collection!)]).sort()
  }
  assert.deepEqual(await pages({}), [['/articles', 'Articles', 'article'], ['/authors', 'Authors', 'author'], ['/series', 'Series', 'page-series']])
  const own = (more = '') => ({ 'page/writing.md': `---\ntype: CollectionPage\ntitle: Writing\ncollection: article\n${more}---\n` })
  assert.deepEqual(await pages({ ...own(), 'data/collection.yml': 'author:\n' }), [['/series', 'Series', 'page-series'], ['/writing', 'Writing', 'article']])
  assert.deepEqual(await pages(own('published: false\n')), [['/authors', 'Authors', 'author'], ['/series', 'Series', 'page-series']])
})

test('has the collections of every site, its own, and its series', async (t) => {
  const { site } = await siteWith(t, { 'data/collection.yml': 'article: { title: Writing }\nevent: { title: Events, memberType: https://schema.org/Event }\n', 'data/event.yml': 'launch: { title: Launch }\n', 'data/page-series.yml': series('/two') })
  const article = site.collection('article')!
  assert.deepEqual([site.nameOf(article), site.placeOf(article), titleOf(article), [...article.memberTypes]], ['article', '/articles', 'Writing', ['https://ns.rdf.link/page/Article']])
  const event = site.collection('event')!
  assert.deepEqual([site.placeOf(event), titleOf(event), [...event.memberTypes], site.members(event).map(titleOf)], [undefined, 'Events', ['https://schema.org/Event'], ['Launch']])
  assert.equal(site.placeOf(site.collection('examples')!), '/series#examples')
  assert.equal(site.collection('missing'), undefined)
})

test('finds what each author is the author of: pages, and contributions to them', async (t) => {
  const { site } = await siteWith(t, {
    'config.yml': config('pageDefaults: { override: { targetNode: [/, /404, /bookmarks, /feed.xml], author: ada } }'),
    'data/author.yml': 'ada: { authorName: Ada }\nbob: { authorName: Bob }\neve: { authorName: Eve }\n',
    'page/one.md': '---\ntitle: One\nauthor: [ada, eve]\ndateIssued: 2026-01-01\ncontribution: [{ author: bob, description: Review }, { author: bob, description: Translation }]\n---\n',
    'page/two.md': '---\ntitle: Two\nauthor: bob\npublished: false\n---\n',
    'page/help.md': '---\ntype: Documentation\ntitle: Help\nauthor: bob\n---\n',
  })
  const pagesBy = (name: string) => {
    const { written, contributed } = site.pagesBy(site.author(name))
    return [written.map(({ url }) => url), contributed.map(({ page, contributions }) => [page.url, ...contributions.map(({ description }) => [...description.values()][0])])]
  }
  /* Not the feed, nor the bookmarks and 404 pages, which take the default author */
  assert.deepEqual(pagesBy('ada'), [['/one', '/'], []])
  assert.deepEqual(pagesBy('eve'), [['/one'], []])
  assert.deepEqual(pagesBy('bob'), [['/help'], [['/one', 'Review', 'Translation']]])
})

/* A type of data and a type of page, with what their files of the object folder add */
const TYPES = {
  'data/collection.yml': 'gig: { title: Gigs, memberType: Gig }\n',
  'data/gig.yml': 'launch: { title: Launch, startDate: 2027-03-04T18:00Z, endDate: 2027-03-05, performer: [Ada, Bo], seats: 20, image: /img/gig.jpg, page: /two }\n',
  'type/gig.yml': 'class: https://schema.org/Event\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date, maxCount: 1 }\n  endDate: { path: https://schema.org/endDate, datatype: Date, maxCount: 1 }\n  performer: { path: https://schema.org/performer, datatype: Text }\n  seats: { path: https://example.com/seats, datatype: Integer, maxCount: 1 }\n  image: { path: https://schema.org/image, datatype: File, maxCount: 1 }\n  page: { path: https://example.com/page, class: Page, maxCount: 1 }\n  note: { path: https://example.com/note, datatype: Markdown, maxCount: 1 }\n',
}

test("has objects of the site's own types, with their properties, and what the site adds", async (t) => {
  const object = 'export default (Gig) => class extends Gig { get days() { return Math.ceil((this.endDate - this.startDate) / 864e5) + 1 } }\n'
  const { site } = await siteWith(t, { ...TYPES, 'object/gig.js': object })
  const [gig] = site.members<Page & Record<string, any>>(site.collection('gig')!) as [Page & Record<string, any>]
  assert.deepEqual([titleOf(gig), gig.startDate.text, [...gig.performer], gig.seats, gig.image?.format?.mediaType, titleOf(gig.page), gig.note, gig.days],
    ['Launch', '2027-03-04T18:00:00Z', ['Ada', 'Bo'], 20, 'image/jpeg', 'Two', undefined, 2])
  gig.seats = 30
  gig.performer.delete('Bo')
  const again = site.item<Page & Record<string, any>>(gig)
  assert.deepEqual([again.seats, [...again.performer]], [30, ['Ada']])

  await assert.rejects(siteWith(t, { ...TYPES, 'object/gig.js': 'export default () => class {}\n' }), /object of the type Gig must be a class that extends/)
  await assert.rejects(siteWith(t, { ...TYPES, 'object/party.js': 'export default 1\n' }), /object\/party\.js: its type is missing[^]*object\/party\.js: must export a function/)
})

test('shows a page with the template that it names, or has by default, before that of its type', async (t) => {
  const bold = 'export default (page, { content, html, text }) => html`<b>${text(page.title)}</b>${content}`\n'
  const page = (more = '') => `---\ntype: Gig\ntitle: Gig\n${more}---\n\nMusic.\n`
  const types = { 'type/gig.yml': 'class: https://example.com/Gig\nsubClassOf: Page\n', 'template/gig.js': 'export default (_, { html }) => html`<i>Gig</i>`\n', 'template/bold.js': bold }
  const site = await siteWith(t, { ...types, 'page/a.md': page('template: bold\n'), 'page/b.md': page() })
  assert.match(render(site).get('a.html')!, /<b>Gig<\/b><p>Music/)
  assert.match(render(site).get('b.html')!, /<i>Gig<\/i>/)
  assert.equal(site.site.page('/a')?.template, 'bold')

  const byDefault = await siteWith(t, { 'template/bold.js': bold, 'config.yml': config('pageDefaults: { override: [{ targetClass: Article, template: bold }, { targetNode: /two, template: }] }') })
  assert.match(render(byDefault).get('one.html')!, /<b>One<\/b>/)
  assert.doesNotMatch(render(byDefault).get('two.html')!, /<b>Two<\/b>/)
  /* Neither is HTML */
  assert.deepEqual([(await siteWith(t, { 'template/bold.js': bold, 'config.yml': config('pageDefaults: { template: bold }') })).site.feed?.template], [undefined])

  await assert.rejects(siteWith(t, { 'page/a.md': '---\ntitle: A\ntemplate: none\n---\n' }), /page\/a\.md: template names none, which is not a file in template, or one of bookmarks, home, not-found/)
  await assert.rejects(siteWith(t, { 'template/bold.js': bold }), /template\/bold\.js: its type is missing, in type\/bold\.yml, or a page with template: bold/)
})

test('has default templates that any page can name, and a site can replace', async (t) => {
  const page = (template: string) => `---\ntype: Page\ntitle: Start\ndescription: About.\nrelated: /two\ntemplate: ${template}\n---\n\nHello.\n`
  const files = render(await siteWith(t, { 'page/a.md': page('home'), 'page/b.md': page('not-found'), 'page/c.md': page('bookmarks') }))
  assert.match(files.get('a.html')!, /<p>About\.<\/p>\s*<p>Hello\.<\/p>\s*<h2>Latest articles<\/h2>/)
  assert.match(files.get('b.html')!, /<p>About\.<\/p>\s*<p>Hello\.<\/p>\s*<ul><li><a href="\/two">/)
  assert.match(files.get('c.html')!, /<p>Hello\.<\/p>\s*<page-bookmark-list/)

  const own = "export default (_, { html }) => html`<b>Own</b>`\n"
  const replaced = render(await siteWith(t, { 'template/home.js': own }))
  assert.match(replaced.get('index.html')!, /<b>Own<\/b>/)
  const named = render(await siteWith(t, { 'template/people.js': own, 'config.yml': config('pageDefaults: { override: { targetNode: [/authors, /404], template: people } }') }))
  for (const name of ['authors.html', '404.html']) assert.match(named.get(name)!, /<b>Own<\/b>/, name)
})

test('gives templates links to pages, authors and series, or only their names without a page', async (t) => {
  const files = (template: string) => ({ 'type/note.yml': 'class: https://example.org/Note\nsubClassOf: Page\n', 'page/note.md': '---\ntype: Note\ntitle: A note\nurl: /note\n---\n', 'data/page-series.yml': series('/one'), 'template/note.ts': template })
  const template = "export default (page, { html, link, site }) => html`<p>${[link(site.page('/one')), link(site.author('ada')), link(site.collection('examples'))].map((one) => html`[${one}]`)}</p>`\n"
  assert.match(render(await siteWith(t, files(template))).get('note.html')!, /<p>\[<a href="\/one">One<\/a>\]\[<a href="\/authors#ada">Ada<\/a>\]\[<a href="\/series#examples">Examples<\/a>\]<\/p>/)
  const without = { ...files(template), 'data/collection.yml': 'author:\n' }
  assert.match(render(await siteWith(t, without)).get('note.html')!, /\[Ada\]/)
})
