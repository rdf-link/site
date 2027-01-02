import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CollectionPage, Page, PageSeries } from '../src/object/page/mod.ts'
import { render } from '../src/mod.ts'
import { addressOf, placeOf } from '../src/site/mod.ts'
import { pagesBy } from '../src/default/template/authors.ts'
import { siteWith } from './fixture.ts'

const series = (...pages: string[]) => `examples:\n  title: Examples\n  page: [${pages.join(', ')}]\n`

const config = (properties: string) => `title: Test site\nurl: https://example.org\n${properties}\n`

const titleOf = ({ title }: { title: Map<string, string> }) => [...title.values()][0]

test('gives pages the defaults of their type', async (t) => {
  const { site, types } = await siteWith(t)
  const one = site.page('/one')!
  assert.deepEqual([types.nameOf(one), one.languageTag, one.inFeed, one.outlineMinLevel], ['Article', 'en-GB', true, 2])
  const help = site.page('/help')!
  assert.deepEqual([types.nameOf(help), help.inFeed], ['Documentation', false])
  assert.equal(types.nameOf(site.page('/articles')!), 'CollectionPage')
})

test('has defaults for a page itself before those for its type, in any order', async (t) => {
  const { site } = await siteWith(t, { 'site.yml': config(`pageDefaults:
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
  const { site, types } = await siteWith(t, { 'page/a.md': '---\ntype: Article\ntitle: A\n---\n' })
  assert.deepEqual(types.members(site.collection('article')!).map(({ url }) => url), ['/two', '/one', '/a'])
})

test('has objects for all that a page refers to', async (t) => {
  const { site } = await siteWith(t, { 'page/one.md': '---\ntitle: One\nauthor: ada\nrelated: [link:example, /two, authors]\nbreadcrumb: /help\ndateIssued: 2026-01-01\n---\n' })
  const one = site.page('/one')!
  assert.deepEqual([...one.authors].map(({ name }) => name), ['Ada'])
  assert.deepEqual([...one.related].map((item) => [titleOf(item), addressOf(item, site)]).sort(), [['Authors', '/authors'], ['Example', 'https://example.com/'], ['Two', '/two']])
  assert.deepEqual(one.breadcrumb?.map(titleOf), ['Help'])
  assert.deepEqual([one.dateIssued?.text, one.dateIssued?.hasTime], ['2026-01-01', false])
  assert.equal(site.page('/missing'), undefined)
})

test('has the references that every site has, which the site can change, remove or add to', async (t) => {
  const files = {
    'site.yml': config('gitSourceControlUri: https://github.com/example/site\nfooterNavigation: [link:one, link:authors, link:example, link:source-code, link:feed, /help]'),
    'data/reference.yml': 'one:\n  target: /one\n  icon: /one.svg\nauthors:\n  title: People\ntop:\nexample:\n  title: Example\n  target: https://example.com/\n  tag: [A, B]\n  dateCreated: 2026-01-01\nsource-code:\n  title: Source code on GitHub\n  target: https://github.com/example/site\n  icon: /icon/github.svg\n',
  }
  const { site } = await siteWith(t, files)
  assert.deepEqual(site.footerNavigation?.map((item) => [titleOf(item), addressOf(item, site), item.icon && site.local(item.icon.value)]), [
    ['One', '/one', '/one.svg'],
    ['People', '/authors', '/icon/author.svg'],
    ['Example', 'https://example.com/', undefined],
    ['Source code on GitHub', 'https://github.com/example/site', '/icon/github.svg'],
    ['Feed', '/feed.xml', '/icon/rss.svg'],
    /* A page without a link is itself */
    ['Help', '/help', undefined],
  ])
  const [example] = [...site.references].filter(({ target }) => target === 'https://example.com/')
  assert.deepEqual([[...example!.tags].map(({ title }) => [...title.values()][0]), example!.dateCreated?.text], [['A', 'B'], '2026-01-01'])
  /* All of them, but the one that it removes */
  assert.deepEqual([...site.references].map(({ identifier }) => identifier).sort(), ['articles', 'authors', 'bookmarks', 'example', 'feed', 'home', 'mit-license', 'one', 'series', 'source-code'].sort())
  assert.equal(example!.value, 'urn:link:example:reference:example')

  const { site: withoutFeed } = await siteWith(t, { 'data/page.yml': '/feed.xml:\n' })
  assert.equal(withoutFeed.feed, undefined)
  assert.ok(![...withoutFeed.references].some(({ identifier }) => identifier === 'feed'))
})

test('has the assets that it declares, each with the format of its extension', async (t) => {
  const { site } = await siteWith(t, { 'asset/CNAME': '', 'asset/img/My photo.JPG': '' })
  const formats = Object.fromEntries([...site.assets].map(({ url, format }) => [url, format?.mediaType]))
  assert.equal(formats['/img/My%20photo.JPG'], 'image/jpeg')
  assert.equal(formats['/a.svg'], 'image/svg+xml')
  assert.ok('/CNAME' in formats && formats['/CNAME'] === undefined)
})

test('finds the series of a page', async (t) => {
  const partsOf = async (content: string, url: string) => {
    const { site } = await siteWith(t, { 'data/page-series.yml': content })
    const page = site.page(url)!
    return [...page.series].map((item) => [item.identifier, item.positionOf(page)]).sort()
  }
  assert.deepEqual(await partsOf(series('/two', '/one'), '/one'), [['examples', 2]])
  assert.deepEqual(await partsOf(series('/two', '/one'), '/help'), [])
  assert.deepEqual(await partsOf(`${series('/two', '/one')}basics:\n  title: Basics\n  page: /one\n`, '/one'), [['basics', 1], ['examples', 2]])
})

test('stops on series it cannot show', async (t) => {
  const load = (content: string) => siteWith(t, { 'data/page-series.yml': content })
  await assert.rejects(load(series('/missing')), /examples: page names \/missing, which is not on this site/)
  await assert.rejects(load(series('/one', '/one')), /examples: lists \/one more than once/)
  await assert.rejects(load('examples:\n  page: [/one]\n'), /examples: title is missing/)
  await assert.rejects(load('My series:\n  title: Mine\n'), /must be a name without spaces/)
})

test('has pages without a type as articles, with their defaults', async (t) => {
  const { site, types } = await siteWith(t, { 'page/one.md': '---\ntitle: One\n---\n', 'page/two.md': '---\ntitle: Two\ntype:\n---\n' })
  assert.deepEqual(types.members(site.collection('article')!).map(({ url, outlineMinLevel }) => [url, outlineMinLevel]), [['/one', 2], ['/two', 2]])
})

test('stops on two pages with one address, and a page without front matter', async (t) => {
  await assert.rejects(siteWith(t, { 'page/one.md': '---\ntype: Article\ntitle: One\nurl: /two\n---\n' }), /page\/two\.md has the address of page\/one\.md: https:\/\/example\.org\/two/)
  await assert.rejects(siteWith(t, { 'page/one.md': 'Text' }), /one\.md has no front matter/)
})

test('stops on what only its RDF shows to be wrong, with what is', async (t) => {
  await assert.rejects(siteWith(t, {
    'page/one.md': '---\ntitle: One\ntranslation: { language: fr, url: /two }\n---\n',
    'page/two.md': '---\ntitle: Two\nlanguage: de\n---\n',
  }), /page\/two\.md: language must have a single value$/)
})

test('has a page for articles, authors and series, which the site can replace or remove', async (t) => {
  const pages = async (files: Record<string, string>) => {
    const { site, types } = await siteWith(t, files)
    return [...site.pages].filter((page) => types.nameOf(page) === 'CollectionPage')
      .map((page) => [page.url, titleOf(page), types.object<CollectionPage>(page).collection!.identifier]).sort()
  }
  assert.deepEqual(await pages({}), [['/articles', 'Articles', 'article'], ['/authors', 'Authors', 'author'], ['/series', 'Series', 'page-series']])
  const own = (more = '') => ({ 'page/writing.md': `---\ntype: CollectionPage\ntitle: Writing\ncollection: article\n${more}---\n` })
  assert.deepEqual(await pages({ ...own(), 'data/collection.yml': 'author:\n' }), [['/series', 'Series', 'page-series'], ['/writing', 'Writing', 'article']])
  assert.deepEqual(await pages(own('isPublished: false\n')), [['/authors', 'Authors', 'author'], ['/series', 'Series', 'page-series']])
})

test('has the collections of every site, its own, and its series', async (t) => {
  const { site, types } = await siteWith(t, { 'data/collection.yml': 'article: { title: Writing }\nevent: { title: Events, memberType: Event }\n', 'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: Describable\n', 'data/event.yml': 'launch: { title: Launch }\n', 'data/page-series.yml': series('/two') })
  const article = site.collection('article')!
  assert.deepEqual([article.identifier, placeOf(article, site), titleOf(article), [...article.memberTypes]], ['article', '/articles', 'Writing', ['https://ns.rdf.link/page/Article']])
  const event = site.collection('event')!
  assert.deepEqual([placeOf(event, site), titleOf(event), [...event.memberTypes], types.members(event).map(titleOf)], [undefined, 'Events', ['https://schema.org/Event'], ['Launch']])
  assert.equal(placeOf(site.collection('examples')!, site), '/series#examples')
  assert.equal(site.collection('missing'), undefined)
})

test('finds what each author is the author of: pages, and contributions to them', async (t) => {
  const { site } = await siteWith(t, {
    'site.yml': config('pageDefaults: { override: { targetNode: [/, /404, /bookmarks, /feed.xml], author: ada } }'),
    'data/author.yml': 'ada: { authorName: Ada }\nbob: { authorName: Bob }\neve: { authorName: Eve }\n',
    'page/one.md': '---\ntitle: One\nauthor: [ada, eve]\ndateIssued: 2026-01-01\ncontribution: [{ author: bob, description: Review }, { author: bob, description: Translation }]\n---\n',
    'page/two.md': '---\ntitle: Two\nauthor: bob\nisPublished: false\n---\n',
    'page/help.md': '---\ntype: Documentation\ntitle: Help\nauthor: bob\n---\n',
  })
  const by = (name: string) => {
    const { written, contributed } = pagesBy(site.author(name)!, site)
    return [written.map(({ url }) => url), contributed.map(({ page, contributions }) => [page.url, ...contributions.map(({ description }) => [...description.values()][0])])]
  }
  /* Not the feed, nor the 404 page, which take the default author */
  assert.deepEqual(by('ada'), [['/one', '/bookmarks', '/'], []])
  assert.deepEqual(by('eve'), [['/one'], []])
  assert.deepEqual(by('bob'), [['/help'], [['/one', 'Review', 'Translation']]])
})

/* A type of data and a type of page, with what their files of the object folder add */
const TYPES = {
  'data/collection.yml': 'gig: { title: Gigs, memberType: Gig }\n',
  'data/gig.yml': 'launch: { title: Launch, startDate: 2027-03-04T18:00Z, endDate: 2027-03-05, performer: [Ada, Bo], seats: 20, image: /img/gig.jpg, page: /two }\n',
  'model/gig.yml': 'class: https://schema.org/Event\nsubClassOf: [Describable, Identifiable]\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date, maxCount: 1 }\n  endDate: { path: https://schema.org/endDate, datatype: Date, maxCount: 1 }\n  performer: { path: https://schema.org/performer, datatype: Text }\n  seats: { path: https://example.com/seats, datatype: Integer, maxCount: 1 }\n  image: { path: https://schema.org/image, class: File, maxCount: 1 }\n  page: { path: https://example.com/page, class: Page, maxCount: 1 }\n  note: { path: https://example.com/note, datatype: Markdown, maxCount: 1 }\n',
}

test("has objects of the site's own types, with their properties, and what the site adds", async (t) => {
  const object = 'export default (Gig) => class extends Gig { get days() { return Math.ceil((this.endDate - this.startDate) / 864e5) + 1 } }\n'
  const { site, types } = await siteWith(t, { ...TYPES, 'object/gig.js': object })
  const [gig] = types.members<Page & Record<string, any>>(site.collection('gig')!) as [Page & Record<string, any>]
  assert.deepEqual([titleOf(gig), gig.startDate.text, [...gig.performer], gig.seats, gig.image?.format?.mediaType, titleOf(gig.page), gig.note, gig.days],
    ['Launch', '2027-03-04T18:00:00Z', ['Ada', 'Bo'], 20, 'image/jpeg', 'Two', undefined, 2])

  await assert.rejects(siteWith(t, { ...TYPES, 'object/gig.js': 'export default () => class {}\n' }), /object of the type Gig must be a class that extends/)
  await assert.rejects(siteWith(t, { ...TYPES, 'object/party.js': 'export default 1\n' }), /object\/party\.js must export a function/)
})

test('shows a page with the template that it names, or has by default, before that of its type', async (t) => {
  const bold = 'export default (page, { content, html, text }) => html`<b>${text(page.title)}</b>${content}`\n'
  const page = (more = '') => `---\ntype: Gig\ntitle: Gig\n${more}---\n\nMusic.\n`
  const types = { 'model/gig.yml': 'class: https://example.com/Gig\nsubClassOf: Page\n', 'template/gig.js': 'export default (_, { html }) => html`<i>Gig</i>`\n', 'template/bold.js': bold }
  const site = await siteWith(t, { ...types, 'page/a.md': page('template: bold\n'), 'page/b.md': page() })
  assert.match(render(site).get('a.html')!, /<b>Gig<\/b><p>Music/)
  assert.match(render(site).get('b.html')!, /<i>Gig<\/i>/)
  assert.equal(site.site.page('/a')?.template, 'bold')

  const byDefault = await siteWith(t, { 'template/bold.js': bold, 'site.yml': config('pageDefaults: { override: [{ targetClass: Article, template: bold }, { targetNode: /two, template: }] }') })
  assert.match(render(byDefault).get('one.html')!, /<b>One<\/b>/)
  assert.doesNotMatch(render(byDefault).get('two.html')!, /<b>Two<\/b>/)
  /* It has its own, as it isn't HTML */
  assert.deepEqual([(await siteWith(t, { 'template/bold.js': bold, 'site.yml': config('pageDefaults: { template: bold }') })).site.feed?.template], ['feed'])

  await assert.rejects(siteWith(t, { 'page/a.md': '---\ntitle: A\ntemplate: none\n---\n' }), /page\/a\.md: template names none, which is not one of/)
})

test('replaces a default template with one of the same name', async (t) => {
  const own = "export default (_, { html }) => html`<b>Own</b>`\n"
  assert.match(render(await siteWith(t, { 'template/bookmarks.js': own })).get('bookmarks.html')!, /<b>Own<\/b>/)
  const named = render(await siteWith(t, { 'template/people.js': own, 'site.yml': config('pageDefaults: { override: { targetNode: [/authors, /404], template: people } }') }))
  for (const name of ['authors.html', '404.html']) assert.match(named.get(name)!, /<b>Own<\/b>/, name)
})

test('gives templates links to pages, authors and series, or only their names without a page', async (t) => {
  const files = (template: string) => ({ 'model/note.yml': 'class: https://example.org/Note\nsubClassOf: Page\n', 'page/note.md': '---\ntype: Note\ntitle: A note\nurl: /note\n---\n', 'data/page-series.yml': series('/one'), 'template/note.ts': template })
  const template = "export default (page, { html, link, site }) => html`<p>${[link(site.page('/one')), link(site.author('ada')), link(site.collection('examples'))].map((one) => html`[${one}]`)}</p>`\n"
  assert.match(render(await siteWith(t, files(template))).get('note.html')!, /<p>\[<a href="\/one">One<\/a>\]\[<a href="\/authors#ada">Ada<\/a>\]\[<a href="\/series#examples">Examples<\/a>\]<\/p>/)
  const without = { ...files(template), 'data/collection.yml': 'author:\n' }
  assert.match(render(await siteWith(t, without)).get('note.html')!, /\[Ada\]/)
})

test('identifies each thing by its name, after the namespace of the site', async (t) => {
  const { site } = await siteWith(t, { 'page/one.md': '---\ntitle: One\nrelated: two\nbreadcrumb: [help, link:example]\nchangelog: help\n---\n', 'data/page-series.yml': series('two', 'one') })
  assert.deepEqual([site.namespacePrefix, site.namespaceUri, site.iri('one')], ['example', 'https://example.org/', 'https://example.org/one'])
  const one = site.page('/one')!
  assert.deepEqual([one.identifier, one.value], ['one', site.iri('one')])
  assert.deepEqual([...one.related].map(({ identifier }) => identifier), ['two'])
  assert.deepEqual(one.breadcrumb?.map((item) => [item.identifier, addressOf(item, site)]), [['help', '/help'], ['example', 'https://example.com/']])
  assert.equal(one.changelog?.identifier, 'help')
  assert.deepEqual([...(site.collection('examples') as PageSeries).pages ?? []].map(({ identifier }) => identifier), ['two', 'one'])
  /* Its URI is the namespace itself */
  assert.equal(site.page('/')?.identifier, undefined)

  const prefixOf = async (properties: string) => (await siteWith(t, { 'site.yml': properties })).site.namespacePrefix
  assert.deepEqual(await Promise.all(['url: https://www.example.org', 'url: https://123.example.org', 'url: https://example.org\nnamespacePrefix: ex'].map(prefixOf)), ['example', 'site', 'ex'])
  await assert.rejects(siteWith(t, { 'site.yml': 'url: https://example.org\nnamespaceUri: https://other.example/\n' }), /namespaceUri must be https:\/\/example\.org\/, which is where its pages are/)
})

test('has references with an id of their own, each its own', async (t) => {
  const reference = (id: string) => `example: { title: Example, target: https://example.com/, id: ${id} }\nother: { title: Other, target: https://other.example/, id: "urn:uuid:7c2f4a0e-3f0b-4f0c-9a51-0d3b6a6f2f11" }\n`
  const { site } = await siteWith(t, { 'data/reference.yml': reference('urn:example:one') })
  assert.ok([...site.references].some(({ value }) => value === 'urn:example:one'))
  await assert.rejects(siteWith(t, { 'data/reference.yml': reference('urn:uuid:7c2f4a0e-3f0b-4f0c-9a51-0d3b6a6f2f11') }), /other has the address of data\/reference\.yml: example/)
  await assert.rejects(siteWith(t, { 'data/reference.yml': reference('https://example.com/') }), /id of a reference must be a URN/)
})

test('has the files that every site has, which the site can replace or remove', async (t) => {
  const urls = async (files: Record<string, string>) => [...(await siteWith(t, files)).site.assets].map(({ url }) => url)
  const byDefault = await urls({})
  for (const url of ['/css/styles.css', '/js/site-nav.js', '/icon/up.svg', '/icon/favicon.svg']) assert.ok(byDefault.includes(url), url)
  const without = await siteWith(t, { 'data/asset.yml': '/js/page-list.js:\n', 'data/page.yml': '/sitemap.xml:\n' })
  const files = render(without)
  assert.ok(!files.has('sitemap.xml') && !files.get('robots.txt')!.includes('Sitemap'))
  assert.ok(!files.get('one.html')!.includes('/js/page-list.js') && files.get('one.html')!.includes('/js/site-nav.js'))
})

test('orders a collection by several properties, each ascending or descending, or else as it is written', async (t) => {
  const collections = { up: 'seats', down: 'seats desc', both: '[seats, startDate desc]', dates: 'startDate asc', titles: 'title desc', plain: '' }
  const { site, types } = await siteWith(t, {
    'data/collection.yml': Object.entries(collections).map(([name, orderBy]) => `${name}: { title: ${name}, memberType: Gig${orderBy && `, orderBy: ${orderBy}`} }\n`).join(''),
    'model/gig.yml': 'class: https://schema.org/Event\nsubClassOf: [Describable, Identifiable]\nproperty:\n  startDate: { datatype: Date }\n  seats: { path: https://example.com/seats, datatype: Integer }\n',
    'data/gig.yml': 'e: { title: E }\nc: { title: C, seats: 2, startDate: 2026-01-03 }\nb: { title: B, seats: 1, startDate: 2026-01-01 }\nd: { title: D, seats: 1, startDate: 2026-01-02 }\na: { title: A, seats: 1, startDate: 2026-01-01 }\n',
  })
  const members = (name: string) => types.members(site.collection(name)!).map(({ identifier }) => identifier).join('')
  /* Those without a value are last either way, and those with the same are by title */
  assert.deepEqual(Object.fromEntries(Object.keys(collections).map((name) => [name, members(name)])),
    { up: 'abdce', down: 'cabde', both: 'dabce', dates: 'abdce', titles: 'edcba', plain: 'ecbda' })
})

test('loads the stylesheets and scripts of a type only where things of it show', async (t) => {
  const files = {
    'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: Describable\n',
    'model/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\n',
    'model/festival.yml': 'class: https://schema.org/Festival\nsubClassOf: Event\n',
    'data/event.yml': 'launch: { title: Launch }\n',
    'data/festival.yml': 'fringe: { title: Fringe }\n',
    'data/collection.yml': 'event: { title: Events, memberType: Event }\nfestival: { title: Festivals, memberType: Festival }\n',
    'data/asset.yml': '/css/event.css: { source: asset/event.css }\n/js/event-card.js: { source: asset/event-card.js }\n/css/recipe.css: { source: asset/event.css }\n',
    'asset/event.css': '', 'asset/event-card.js': '',
    'page/events.md': '---\ntype: CollectionPage\ntitle: Events\ncollection: event\n---\n',
    'page/some.md': '---\ntype: Page\ntitle: Some\n---\n\n{{ list festival }}\n',
    'page/cake.md': '---\ntype: Recipe\ntitle: Cake\n---\n',
    'page/plain.md': '---\ntype: Page\ntitle: Plain\n---\n',
  }
  const types = (stylesheet: string) => ({ 'site.yml': `title: Test
url: https://example.org
type:
  Event: { model: model/event.yml, source: data/event.yml, stylesheet: ${stylesheet}, script: [/js/event-card.js, https://example.com/map.js] }
  Festival: { model: model/festival.yml, source: data/festival.yml }
  Recipe: { model: model/recipe.yml, stylesheet: /css/recipe.css }
  Article: { source: page }
  Collection: { source: data/collection.yml }
  File: { source: data/asset.yml }
  Author: { source: data/author.yml }
  PageSeries: { source: data/page-series.yml }
  Reference: { source: data/reference.yml }
` })
  const pages = render(await siteWith(t, { ...files, ...types('/css/event.css') }))
  const loaded = (name: string) => [...pages.get(name)!.matchAll(/(?:href|src)="([^"]*(?:event|recipe|map)[^"]*\.(?:css|js))"/g)].map(([, url]) => url)
  const ofEvents = ['/css/event.css', '/js/event-card.js', 'https://example.com/map.js']
  assert.deepEqual(['events.html', 'some.html', 'cake.html', 'plain.html'].map(loaded), [ofEvents, ofEvents, ['/css/recipe.css'], []])
  await assert.rejects(siteWith(t, { ...files, ...types('/css/evnt.css') }), /site\.yml: type: Event: stylesheet names \/css\/evnt\.css, which is not a file of this site\. Did you mean \/css\/event\.css\?/)
})
