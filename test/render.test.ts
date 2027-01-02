import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Script } from 'node:vm'
import { render } from '../src/mod.ts'
import { placeOf } from '../src/site/mod.ts'
import { siteWith } from './fixture.ts'

/* The names of the files, without those that aren't pages, which every site has */
const pageFiles = (files: Map<string, string>) => [...files.keys()].filter((name) => !/^(icon|css|js)\/|^(shapes\.ttl|manifest\.json|service-worker\.js)$/.test(name))

/* A page of the site for a collection */
const collectionPage = (collection: string, url: string, more = '', body = '') =>
  ({ [`page/show-${collection}.md`]: `---\ntype: CollectionPage\ntitle: Shown\nurl: ${url}\ncollection: ${collection}\n${more}---\n\n${body}` })

test('writes a file for each page, the feed, robots.txt and the sitemap', async (t) => {
  const files = render(await siteWith(t, { 'page/index.md': '---\ntype: Page\ntitle: Home\nurl: /\n---\n' }))
  assert.deepEqual(pageFiles(files).sort(),
    ['404.html', 'articles.html', 'authors.html', 'bookmarks.html', 'feed.xml', 'help.html', 'index.html', 'offline.html', 'one.html', 'robots.txt', 'series.html', 'sitemap.xml', 'two.html'])
})

test('escapes titles everywhere', async (t) => {
  const title = '</script><b>"A" & B'
  const files = render(await siteWith(t, { 'page/one.md': `---\ntype: Article\ntitle: '${title}'\ndateIssued: 2026-01-01\n---\n` }))
  for (const [name, content] of files) assert.ok(!content.includes('</script><b>'), name)
  assert.match(files.get('one.html')!, /<h1>&lt;\/script&gt;&lt;b&gt;&quot;A&quot; &amp; B<\/h1>/)
  const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(files.get('one.html')!)?.[1]
  assert.equal(JSON.parse(json!)['@graph'].find((node: Record<string, unknown>) => node['@type'] === 'TechArticle').headline, title)
})

test('lists in the feed and the sitemap only the pages meant for them', async (t) => {
  const files = render(await siteWith(t, { 'page/help.md': '---\ntype: Documentation\ntitle: Help\ndateIssued: 2026-01-01\ninSitemap: false\n---\n' }))
  assert.deepEqual([...files.get('feed.xml')!.matchAll(/<id>(.*)<\/id>/g)].map((match) => match[1]),
    ['https://example.org/', 'https://example.org/two', 'https://example.org/one'])
  assert.ok(!files.get('sitemap.xml')!.includes('/help'))
  assert.ok(files.get('sitemap.xml')!.includes('<loc>https://example.org/one</loc>\n    <lastmod>2026-01-01</lastmod>'))
})

test('takes one tag as well as a list', async (t) => {
  const files = render(await siteWith(t, { 'page/one.md': '---\ntype: Article\ntitle: One\ntag: Ink & pen\n---\n' }))
  assert.ok(files.get('articles.html')!.includes('<li><a href="/articles?tag=ink-and-pen">Ink &amp; pen</a></li>'))
  assert.ok(files.get('one.html')!.includes('<li data-pagefind-filter="tag"><a href="/articles?tag=ink-and-pen">Ink &amp; pen</a></li>'))
})

test('has a homepage by default, which any page of the site can replace', async (t) => {
  const home = async (files: Record<string, string> = {}) => render(await siteWith(t, files)).get('index.html')
  const byDefault = (await home())!
  assert.match(byDefault, /<h1>Test site<\/h1>\s*<h2 id="latest-articles">Latest articles<\/h2>/)
  assert.deepEqual([.../<article>([\s\S]*)<\/article>/.exec(byDefault)![1]!.matchAll(/<a href="(.*?)"/g)].map((match) => match[1]), ['/two', '/one', '/help'])
  assert.ok(render(await siteWith(t)).get('sitemap.xml')!.includes('<loc>https://example.org/</loc>'))

  const page = (rest: string) => ({ 'page/index.md': `---\ntype: Page\ntitle: Welcome\nurl: /\n${rest}` })
  const own = (await home(page('---\n\nHello.\n')))!
  assert.match(own, /<h1>Welcome<\/h1>\s*<p>Hello\.<\/p>/)
  assert.doesNotMatch(own, /Latest articles/)
  assert.doesNotMatch((await home(page('---\n')))!, /Latest articles/)
  assert.equal(await home(page('isPublished: false\n---\n')), undefined)

  const collection = (await home(collectionPage('article', '/')))!
  assert.match(collection, /<h1>Shown<\/h1>[\s\S]*class="article-list"/)
})

test('splits a collection page into pages of its page size, with every member', async (t) => {
  const page = async (collection: string, more = '') => render(await siteWith(t, collectionPage(collection, '/shown', more))).get('shown.html')!
  assert.match(await page('article', 'pageSize: 1\n'), /<page-list [^>]*page-size="1">[\s\S]*href="\/two"[\s\S]*href="\/one"/)
  assert.doesNotMatch(await page('article'), /page-size/)
  assert.match(await page('author', 'pageSize: 1\n'), /<page-list page-size="1"><section class="author" id="ada"/)
  assert.doesNotMatch(await page('author'), /<page-list/)
})

test('lists collections and series where Markdown names them', async (t) => {
  const page = render(await siteWith(t, {
    ...collectionPage('article', '/writing'),
    'data/collection.yml': 'guides: { title: Guides, memberType: Documentation }\nnone: { title: None, memberType: Page }\n',
    'data/reference.yml': 'top:\n  title: Up\nexample:\n  title: Example\n  target: https://example.com/\n  dateCreated: 2026-01-01\n',
    'data/page-series.yml': 'examples:\n  title: Examples\n  description: Some.\n  page: [/two, /one]\n',
    'page/index.md': '---\ntype: Article\ntitle: Home\nurl: /\ndateIssued: 2025-01-01\n---\n',
    'page/help.md': '---\ntype: Documentation\ntitle: Help\n---\n\nBefore\n{{ list article limit=1 }}\nAfter\n\n{{list author}}\n\n{{ list page-series }}\n\n{{ list examples limit=1 }}\n\n{{ list guides }}\n\n{{ list reference }}\n\n{{ list none }}\n\n```\n{{ list article }}\n```\n',
  })).get('help.html')!.replace(/>\s+</g, '><')
  const list = (content: string) => `<div class="list" data-pagefind-ignore>${content}</div>`
  const two = '<li><a href="/two">Two</a>, <time datetime="2026-01-02T10:00:00Z">2 January 2026</time></li>'
  for (const part of [
    `<p>Before</p>${list(`<ul>${two}</ul><p><a href="/writing">All articles</a></p>`)}<p>After</p>`,
    list('<ul><li><a href="/authors#ada">Ada</a></li></ul>'),
    list('<ul><li><a href="/series#examples">Examples</a><p>Some.</p></li></ul>'),
    list(`<ol>${two}</ol><p><a href="/series#examples">See all in Examples</a></p>`),
    list('<ul><li><span aria-current="page">Help</span></li></ul>'),
    /* Without the default link that the site changes */
    list('<ul><li><a href="https://example.com/">Example</a>, <time datetime="2026-01-01">1 January 2026</time></li></ul>'),
    list('<ul><li><a href="/bookmarks">Bookmarks</a></li></ul>'),
    '<code>{{ list article }}\n</code>',
  ]) assert.ok(page.includes(part), `${part}\n${page}`)
})

test("shows the site's own data, on a page and in lists", async (t) => {
  const files = {
    'data/collection.yml': 'event: { title: Events, memberType: Event }\n',
    'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: [Describable, Identifiable]\nproperty:\n  title: { minCount: 1 }\n  url: { path: https://schema.org/url, datatype: Url, maxCount: 1 }\n',
    'data/event.yml': 'launch: { title: Launch, description: The first., url: https://example.com/launch }\nparty: { title: Party }\n',
    'page/help.md': '---\ntype: Documentation\ntitle: Help\n---\n\n{{ list event limit=1 }}\n',
  }
  const launch = '<li><a href="https://example.com/launch">Launch</a><p>The first.</p></li>'
  const rendered = render(await siteWith(t, { ...files, ...collectionPage('event', '/events', '', 'Come along.\n') }))
  assert.ok(rendered.get('help.html')!.replace(/>\s+</g, '><').includes(`<ul>${launch}</ul><p><a href="/events">See all in Events</a></p>`))
  assert.ok(rendered.get('events.html')!.replace(/>\s+</g, '><').includes(`<h1>Shown</h1><p>Come along.</p><ul>${launch}<li>Party</li></ul>`))
  assert.doesNotMatch(render(await siteWith(t, files)).get('help.html')!, /See all/)
})

test("shows entries of the site's own types, with its template if it has one", async (t) => {
  const property = (name: string, datatype: string, more = '') => `  ${name}: { path: https://schema.org/${name}, ${['File', 'Page'].includes(datatype) ? 'class' : 'datatype'}: ${datatype}${more} }\n`
  const files = {
    ...collectionPage('gig', '/gigs'),
    'data/collection.yml': 'gig: { title: Gigs, memberType: MusicEvent }\n',
    'model/music-event.yml': `class: https://schema.org/MusicEvent\nsubClassOf: [Describable, Identifiable]\nproperty:\n${property('startDate', 'Date')}${property('location', 'Text', ', label: where')}${property('isAccessibleForFree', 'Boolean')}${property('sameAs', 'Url')}${property('performer', 'Text')}${property('image', 'File')}${property('subjectOf', 'Page')}  seats: { path: https://example.com/seats, datatype: Number }\n  note: { path: https://example.com/note, datatype: Markdown }\n`,
    'page/later.md': '---\ntype: Article\ntitle: Later\nisPublished: false\n---\n',
    'data/music-event.yml': 'launch: { title: Launch, startDate: 2027-03-04T18:00:00Z, location: A & B, isAccessibleForFree: false, sameAs: /one, performer: [Ada, Bo], image: /img/gig.jpg, subjectOf: [/two, /later], seats: 0, note: "*Loud*" }\nparty: { title: Party, location: }\n',
  }
  const page = render(await siteWith(t, files)).get('gigs.html')!
  assert.ok(page.replace(/>\s+</g, '><').includes('<li>Launch<dl><dt>Start date</dt><dd><time datetime="2027-03-04T18:00:00Z">4 March 2027, 18:00 +00:00</time></dd><dt>Where</dt><dd>A &amp; B</dd><dt>Is accessible for free</dt><dd>No</dd><dt>Same as</dt><dd><a href="/one">/one</a></dd><dt>Performer</dt><dd>Ada</dd><dd>Bo</dd><dt>Image</dt><dd><a href="/img/gig.jpg">/img/gig.jpg</a></dd><dt>Subject of</dt><dd><a href="/two">Two</a></dd><dt>Seats</dt><dd>0</dd><dt>Note</dt><dd><p><em>Loud</em></p>'), page)
  assert.ok(page.includes('<li>Party</li>'))
  const data = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page)![1]!)
  assert.deepEqual(data['@graph'].filter((node: Record<string, unknown>) => node['@type'] === 'MusicEvent'), [
    { '@type': 'MusicEvent', name: 'Launch', startDate: '2027-03-04T18:00:00Z', location: 'A & B', isAccessibleForFree: false, sameAs: 'https://example.org/one', performer: ['Ada', 'Bo'], image: 'https://example.org/img/gig.jpg', subjectOf: 'https://example.org/two', 'https://example.com/seats': 0, 'https://example.com/note': 'Loud' },
    { '@type': 'MusicEvent', name: 'Party' },
  ])

  const template = 'export default ({ title, location }: { title: Map<string, string>, location?: string }, { html, optional, text }: any) => html`<b>${text(title)}</b>${optional`, ${location}`}`\n'
  const own = render(await siteWith(t, { ...files, 'template/music-event.ts': template })).get('gigs.html')!
  assert.ok(own.includes('<li><b>Launch</b>, A &amp; B</li><li><b>Party</b></li>'), own)
  const untold = await siteWith(t, { ...files, 'template/music-event.js': 'export default ({ title }, { html }) => html`${title}`\n' })
  assert.throws(() => render(untold), /can be in several languages: use text/)
})

test("shows pages of the site's own types, with its template if it has one", async (t) => {
  const files = {
    ...collectionPage('recipe', '/recipes'),
    'site.yml': 'title: Test site\nurl: https://example.org\npageDefaults: { override: { targetClass: Recipe, description: Tasty. } }\n',
    'data/collection.yml': 'recipe: { title: Recipes, memberType: Recipe }\n',
    'data/page.yml': '/feed.xml: { collection: recipe }\n',
    'model/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  recipeYield: { path: https://schema.org/recipeYield, datatype: Number, label: servings }\n',
    'page/cake.md': '---\ntype: Recipe\ntitle: Cake\ndateIssued: 2026-01-01\nrecipeYield: 8\n---\n\nMix it.\n',
    'page/help.md': '---\ntype: Documentation\ntitle: Help\n---\n\nHelp.\n\n{{ list recipe }}\n',
  }
  const rendered = render(await siteWith(t, files))
  assert.match(rendered.get('cake.html')!, /<p>Mix it\.<\/p>\s*<dl><dt>Servings<\/dt><dd>8<\/dd><\/dl>/)
  assert.match(rendered.get('cake.html')!, /<meta name="description" content="Tasty\."/)
  for (const name of ['recipes.html', 'help.html']) assert.match(rendered.get(name)!, /<li><a href="\/cake">Cake<\/a>, <time/, name)
  assert.match(rendered.get('feed.xml')!, /<title>Cake<\/title>/)

  const own = render(await siteWith(t, { ...files, 'template/recipe.js': 'export default ({ recipeYield }, { content, html }) => html`<p>For ${recipeYield}</p>${content}`\n' }))
  assert.match(own.get('cake.html')!, /<p>For 8<\/p><p>Mix it\.<\/p>/)

  const listing = (name: string) => ({ ...files, 'template/recipe.js': `export default (_, { content, html, list }) => html\`\${content}\${list('${name}', 1)}\`\n` })
  assert.match(render(await siteWith(t, listing('recipe'))).get('cake.html')!, /<p>Mix it\.<\/p>\s*<div class="list" data-pagefind-ignore>\s*<ul><li><span aria-current="page">Cake<\/span>/)
  const missing = await siteWith(t, listing('recipes'))
  assert.throws(() => render(missing), /page\/cake\.md: lists recipes, which is not a collection/)
  assert.match(render(await siteWith(t, { ...files, 'page/cake.md': '---\ntitle: Cake\n---\n' })).get('recipes.html')!, /No pages yet/)
})

test('has a page for a series, which is not the series itself', async (t) => {
  const files = render(await siteWith(t, { ...collectionPage('examples', '/examples'), 'data/page-series.yml': 'examples:\n  title: Examples\n  page: [/two, /one]\n' }))
  assert.match(files.get('examples.html')!, /<ol><li><a href="\/two">Two<\/a>/)
  assert.match(files.get('examples.html')!, /"@id": "urn:link:example:page-series:examples"/)
  assert.match(files.get('series.html')!, /<h2 id="examples-title"><a href="\/examples">Examples<\/a><\/h2>/)
  assert.match(files.get('one.html')!, /<span>Series<\/span> <a href="\/examples">Examples<\/a>/)
})

/* What is in the article element of the 404 page, and after it */
const notFound = (files: Map<string, string>) => /<article>([\s\S]*)<\/main>/.exec(files.get('404.html')!)![1]!

test('has a page for missing addresses by default', async (t) => {
  const files = render(await siteWith(t, { 'page/index.md': '---\ntype: Page\ntitle: Test site\nurl: /\n---\n' }))
  assert.match(notFound(files), /<h1>Page not found<\/h1>[\s\S]*<p>There is no page at this address\./)
  assert.deepEqual([...notFound(files).matchAll(/<a href="(.*?)">(.*?)<\/a>/g)].map(([, url, title]) => [url, title]), [['/articles', 'Articles'], ['/', 'Home']])
  assert.ok(!files.get('404.html')!.includes('data-pagefind-body'))
  assert.ok(!files.get('sitemap.xml')!.includes('/404'))
  /* Whatever the site says of every page */
  const all = render(await siteWith(t, { 'site.yml': 'title: Test\nurl: https://example.org\npageDefaults: { inFeed: true, inSearch: true, inSitemap: true, dateIssued: 2026-01-01 }\n' }))
  assert.ok(!all.get('404.html')!.includes('data-pagefind-body'))
  for (const name of ['feed.xml', 'sitemap.xml']) assert.doesNotMatch(all.get(name)!, /<(id|loc)>[^<]*(404|robots\.txt|sitemap\.xml)</, name)
})

test("has a site's own page for missing addresses instead, as for any other default page, but never lists it", async (t) => {
  const own = (properties: string) => siteWith(t, { 'page/404.md': `---\ntitle: Lost & found\n${properties}---\n\nTry the *search*.\n` })
  const site = await own('language: fr\nrelated: /one\nimage: /img/lost.png\n')
  const files = render(site)
  assert.equal(site.site.notFoundPage?.url, '/404')
  assert.match(notFound(files), /<h1>Lost &amp; found<\/h1>[^]*<em>search<\/em>/)
  assert.match(files.get('404.html')!, /<html lang="fr">[\s\S]*og:image" content="https:\/\/example\.org\/img\/lost\.png"/)
  assert.match(files.get('404.html')!, /<section class="page-links">[^]*href="\/one"/)
  assert.doesNotMatch(files.get('404.html')!, /There is no page at this address|data-pagefind-body/)
  for (const name of ['articles.html', 'feed.xml', 'index.html', 'sitemap.xml']) assert.doesNotMatch(files.get(name)!, /\/404|Lost/, name)

  const without = await own('isPublished: false\n')
  assert.equal(without.site.notFoundPage, undefined)
  assert.ok(!render(without).has('404.html'))
})

test('has the feed that the site describes, or neither it nor robots.txt when left empty', async (t) => {
  const siteWithPages = (pages: string, settings = '') => siteWith(t, {
    'site.yml': `title: Test site\nurl: https://example.org\n${settings}`,
    'data/page.yml': pages,
    'page/help.md': '---\ntype: Documentation\ntitle: Help\ndateIssued: 2026-01-03\n---\n',
    'page/two.md': '---\ntype: Article\ntitle: Two\ndateIssued: 2026-01-02\ninFeed: false\n---\n',
  })
  const listed = (feed: string) => [...feed.matchAll(/<id>(.*)<\/id>/g)].map((match) => match[1]).slice(1)

  assert.deepEqual(listed(render(await siteWithPages('')).get('feed.xml')!), ['https://example.org/one'])

  const loaded = await siteWithPages('/feed.xml:\n/blog/atom.xml: { type: FeedPage, title: News, description: What is new., format: xml, template: feed, collection: [article, documentation] }\n', 'feed: /blog/atom.xml\n')
  const { site } = loaded
  assert.deepEqual([...site.feed!.title.values()], ['News'])
  assert.equal(placeOf(site.collection('article')!, site), '/articles')
  const files = render(loaded)
  const feed = files.get('blog/atom.xml')!
  assert.deepEqual(listed(feed), ['https://example.org/help', 'https://example.org/one'])
  assert.match(feed, /<subtitle>What is new\.<\/subtitle>/)
  assert.match(feed, /<link href="https:\/\/example\.org\/blog\/atom\.xml" rel="self"/)
  assert.match(files.get('one.html')!, /rel="alternate" href="https:\/\/example\.org\/blog\/atom\.xml"/)
  for (const name of ['sitemap.xml', 'bookmarks.html']) assert.doesNotMatch(files.get(name)!, /robots\.txt|<loc>[^<]*atom\.xml|&quot;\/blog/)

  const without = render(await siteWithPages('/feed.xml:\n/robots.txt:\n'))
  assert.ok(!without.has('feed.xml') && !without.has('robots.txt'))
  assert.doesNotMatch(without.get('one.html')!, /application\/atom\+xml/)
})

test('opens the site to every crawler but those disallowed', async (t) => {
  const sitemap = 'Sitemap: https://example.org/sitemap.xml\n'
  assert.equal(render(await siteWith(t)).get('robots.txt'), `User-agent: *\nAllow: /\n\n${sitemap}`)
  const robots = (names: string) => `/robots.txt: { disallowedUserAgent: ${names} }\n`
  assert.equal(render(await siteWith(t, { 'data/page.yml': robots('[GPTBot, CCBot]') })).get('robots.txt'),
    `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\n${sitemap}`)
  assert.match(render(await siteWith(t, { 'data/page.yml': robots('GPTBot') })).get('robots.txt')!, /\nUser-agent: GPTBot\nDisallow: \/\n/)
  /* Only those named, when * is disallowed */
  assert.equal(render(await siteWith(t, { 'data/page.yml': robots('"*", allowedUserAgent: [Googlebot, Bingbot]') })).get('robots.txt'),
    `User-agent: Googlebot\nUser-agent: Bingbot\nAllow: /\n\nUser-agent: *\nDisallow: /\n\n${sitemap}`)
  assert.equal(render(await siteWith(t, { 'data/page.yml': robots('"*"') })).get('robots.txt'), `User-agent: *\nDisallow: /\n\n${sitemap}`)
})

/* An article with an author, a tag and a series, on a site with the files given */
const withArticle = async (t: TestContext, files: Record<string, string>) => render(await siteWith(t, {
  ...files,
  'data/page-series.yml': 'examples:\n  title: Examples\n  page: /one\n',
  'page/one.md': '---\ntype: Article\ntitle: One\nauthor: ada\ntag: Ink\ndateIssued: 2026-01-01\n---\n',
}))

test('links to the pages that list articles, authors and series wherever they are', async (t) => {
  const files = await withArticle(t, { ...collectionPage('article', '/writing'), ...collectionPage('author', '/people'), ...collectionPage('page-series', '/sets') })
  const page = files.get('one.html')!
  assert.match(page, /<dd data-pagefind-filter="author"><a href="\/people#ada" rel="author">Ada<\/a>/)
  assert.match(page, /<li data-pagefind-filter="tag"><a href="\/writing\?tag=ink">Ink<\/a><\/li>/)
  assert.match(page, /<h2 id="title-of-page-series-examples"><span>Series<\/span> <a href="\/sets#examples">Examples<\/a>/)
  assert.match(files.get('writing.html')!, /href="\/writing\?tag=ink"/)
  assert.match(files.get('feed.xml')!, /<uri>https:\/\/example\.org\/people#ada<\/uri>/)
  assert.doesNotMatch([...files.values()].join(''), /href="\/(articles|authors|series)\b/)
})

test('leaves out the links to those pages when a site has none', async (t) => {
  const files = await withArticle(t, { 'data/collection.yml': 'article:\nauthor:\npage-series:\n' })
  const page = files.get('one.html')!
  assert.match(page, /<dt>Author<\/dt><dd data-pagefind-filter="author">Ada<\/dd>/)
  assert.match(page, /<li data-pagefind-filter="tag"><span>Ink<\/span><\/li>/)
  assert.match(page, /<span>Series<\/span> Examples<\/h2>/)
  assert.doesNotMatch(page, /undefined/)
  assert.match(page, /"@id": "urn:link:example:author:ada"/)
  assert.doesNotMatch(files.get('feed.xml')!, /<uri>/)
})

test('has the icons of the site when it sets them, and a default favicon', async (t) => {
  const byDefault = render(await siteWith(t)).get('one.html')!
  assert.match(byDefault, /<link rel="icon" type="image\/svg\+xml" href="\/icon\/favicon\.svg">/)
  assert.doesNotMatch(byDefault, /rel="apple-touch-icon"/)
  assert.doesNotMatch(render(await siteWith(t, { 'site.yml': 'url: https://example.org\nfavicon:\n' })).get('one.html')!, /rel="icon"/)
  const page = render(await siteWith(t, { 'site.yml': 'title: Test site\nurl: https://example.org\nfavicon: /a.ico\ntouchIcon: /b.png\n' })).get('one.html')!
  assert.match(page, /<link rel="icon" type="image\/vnd\.microsoft\.icon" href="\/a\.ico">\s+<link rel="apple-touch-icon" sizes="180x180" href="\/b\.png">/)
})

test('writes the colophon, series, tags and links of an article in the page itself', async (t) => {
  const page = render(await siteWith(t, {
    'data/page-series.yml': 'examples:\n  title: Examples\n  page: [/two, /one, /help]\n',
    'page/one.md': `---
type: Article
title: One & only
author: ada
breadcrumb: [/articles]
tag: Ink & pen
dateIssued: 2026-01-01
dateModified: 2026-01-02T10:00:00Z
versionNumber: "1.1"
priorVersion: { versionNumber: "1.0", url: /two }
related: link:example
---
` })).get('one.html')!.replace(/>\s+</g, '><')
  for (const part of [
    '<ol><li><a href="/">Home</a><span class="separator" aria-hidden="true">/</span></li><li><a href="/articles">Articles</a><span class="separator" aria-hidden="true">/</span></li><li><span aria-current="page">One &amp; only</span></li></ol>',
    '<dt>Author</dt><dd data-pagefind-filter="author"><a href="/authors#ada" rel="author">Ada</a></dd>',
    '<dt>Published</dt><dd data-pagefind-filter="dateIssued:2026-01-01"><time datetime="2026-01-01">1 January 2026</time></dd>',
    '<dt>Updated</dt><dd data-pagefind-filter="dateModified:2026-01-02"><time datetime="2026-01-02T10:00:00Z">2 January 2026, 10:00 +00:00</time></dd>',
    '<dt>Version</dt><dd data-pagefind-filter="versionNumber">1.1</dd><dt>Status</dt><dd data-pagefind-filter="status">Draft</dd>',
    '<dt>Series</dt><dd><a href="#page-series-examples" data-pagefind-filter="series">Examples</a>, part 2 of 3</dd>',
    '<dt>Prior versions</dt><dd><a href="/two" data-pagefind-filter="priorVersion">1.0</a></dd>',
    '<li data-pagefind-filter="tag"><a href="/articles?tag=ink-and-pen">Ink &amp; pen</a></li>',
    '<li><a href="/two">Two</a></li><li><span aria-current="page">One &amp; only</span></li><li><a href="/help">Help</a></li>',
    '<a href="/two" rel="prev"><span>Previous</span> Two</a><a href="/help" class="next" rel="next"><span>Next</span> Help</a>',
    '<li><a href="https://example.com/">Example</a></li>',
  ]) assert.ok(page.includes(part), `${part}\n${page}`)
})

test('shows every series an article is in', async (t) => {
  const pageWith = async (series: string) => render(await siteWith(t, { 'data/page-series.yml': series })).get('one.html')!.replace(/>\s+</g, '><')
  const article = (page: string) => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page)![1]!)['@graph']
    .find((node: Record<string, unknown>) => node['@type'] === 'TechArticle')
  const examples = 'examples:\n  title: Examples\n  page: [/two, /one]\n'

  const page = await pageWith(`${examples}basics:\n  title: Basics\n  page: [/one, /help]\n`)
  assert.ok(page.includes('<dt>Series</dt><dd><a href="#page-series-basics" data-pagefind-filter="series">Basics</a>, part 1 of 2</dd><dd><a href="#page-series-examples" data-pagefind-filter="series">Examples</a>, part 2 of 2</dd>'))
  assert.deepEqual([...page.matchAll(/<nav class="page-series" id="(.*?)"/g)].map((match) => match[1]), ['page-series-basics', 'page-series-examples'])
  /* None before the first, or after the last */
  assert.deepEqual([...page.matchAll(/href="([^"]*)"(?: class="next")? rel="(prev|next)"/g)].map((match) => [match[1], match[2]]), [['/help', 'next'], ['/two', 'prev']])
  assert.deepEqual(article(page).isPartOf.map((part: Record<string, string>) => part['@id']),
    ['https://example.org/#website', 'urn:link:example:page-series:basics', 'urn:link:example:page-series:examples'])
  assert.equal(article(page).position, undefined)
  assert.equal(article(await pageWith(examples)).position, 2)
})

test('has the filters of the site in the search window, with values in articles', async (t) => {
  const config = (more: string) => `title: Test site\nurl: https://example.org\nheaderNavigation: [/articles]\n${more}`
  const page = render(await siteWith(t, {
    'site.yml': config('searchFilter: [type, tag, author, dateIssued]\n'),
    'page/one.md': '---\ntype: Article\ntitle: One\nauthor: ada\ntag: Ink\ndateIssued: 2026-01-01\n---\n',
  })).get('one.html')!
  assert.deepEqual([...page.matchAll(/<pagefind-filter-dropdown filter="(.*?)" label="(.*?)"/g)].map(([, name, label]) => [name, label]),
    [['type', 'Type'], ['tag', 'Tag'], ['author', 'Author'], ['dateIssued', 'Published']])
  for (const value of ['type:Article"', 'tag"', 'author"', 'dateIssued:2026-01-01"']) assert.ok(page.includes(`data-pagefind-filter="${value}`), value)

  const labels = async (more: string, filters = '') => [...render(await siteWith(t, { 'site.yml': config(more), 'data/search-filter.yml': filters })).get('one.html')!.matchAll(/<pagefind-filter-dropdown filter=".*?" label="(.*?)"/g)].map(([, label]) => label)
  assert.deepEqual(await labels(''), ['Type', 'Author', 'Series', 'Tag'])
  assert.deepEqual(await labels('searchFilter: tag\n'), ['Tag'])
  assert.deepEqual(await labels('searchFilter: [dateIssued, type]\n', 'type: { label: Kind }\n'), ['Published', 'Kind'])

  const without = render(await siteWith(t, { 'site.yml': config('searchFilter:\n') })).get('one.html')!
  assert.match(without, /<pagefind-modal>/)
  assert.doesNotMatch(without, /search-filters/)
  await assert.rejects(siteWith(t, { 'site.yml': config('searchFilter: [colour]\n') }), /searchFilter names \/#search-filter-colour|searchFilter names \/colour, which is not on this site/)
})

const LINKS = {
  'site.yml': 'title: Test\nurl: https://example.org\nauthor: ada\npageDefaults: { language: en, format: [html, md, ttl] }\nfooterNavigation: [link:second, link:example]\n',
  'data/reference.yml': 'example: { title: "Example & co", target: https://example.com/, icon: /one.svg }\nsecond: { target: /two, title: { en: The second, fr: La seconde } }\ndraft: { title: Draft, target: /draft }\n',
  'page/draft.md': '---\ntitle: Draft\nisPublished: false\n---\n',
}

test('links to a page by the reference that is named, with its title in the language of each page', async (t) => {
  const files = render(await siteWith(t, { ...LINKS, 'page/one.md': '---\ntitle: One\nbreadcrumb: link:second\nrelated: [link:second, help]\n---\n\nSee [][link:second].\n', 'page/two.md': '---\ntitle: Two\nlanguage: fr\nrelated: link:second\n---\n' }))
  const one = files.get('one.html')!.replace(/>\s+</g, '><')
  for (const part of ['<li><a href="/two">The second</a><span class="separator"', '<li><a href="/help">Help</a></li><li><a href="/two">The second</a></li>', '<a href="/two" title="The second" aria-label="The second">The second</a>',
    '<a href="https://example.com/" title="Example &amp; co" aria-label="Example &amp; co"><svg class="icon" aria-hidden="true"><use href="/one.svg#root"></use></svg></a>']) assert.ok(one.includes(part), part)
  assert.ok(files.get('two.html')!.includes('<a href="/two">La seconde</a>'))
})

test('starts the breadcrumb with the reference to the homepage, or else the homepage', async (t) => {
  const start = async (home: string) => /aria-label="Breadcrumb">\s*<ol>\s*<li>(.*?)<span/.exec(render(await siteWith(t, { 'data/reference.yml': home })).get('one.html')!)?.[1]
  assert.deepEqual([await start(''), await start('home: { title: Start }\n'), await start('home:\n')], ['<a href="/">Home</a>', '<a href="/">Start</a>', '<a href="/">Test site</a>'])
})

test('links to references, and pages, that Markdown names', async (t) => {
  const written = [
    'Read [*this* one][link:example], [link:example][], [the page][help], [][link:second] and [a draft][draft].',
    'Not [example], ![a picture][example], `[a][b]`, [own][mine] or [inline](/one).',
    'A note.[^1][^2]',
    '[mine]: https://mine.example/',
    '[^1]: First.\n\n[^2]: Second.',
  ].join('\n\n')
  const files = render(await siteWith(t, { ...LINKS, 'data/author.yml': 'ada: { authorName: Ada, authorBio: "Wrote [an example][link:example]." }\n', 'page/one.md': `---\ntitle: One\n---\n\n${written}\n` }))
  const one = files.get('one.html')!
  for (const part of [
    'Read <a href="https://example.com/"><em>this</em> one</a>, <a href="https://example.com/">Example &amp; co</a>, <a href="/help">the page</a>, <a href="/two">The second</a> and a draft.',
    'Not [example], ![a picture][example], <code>[a][b]</code>, <a href="https://mine.example/">own</a> or <a href="/one">inline</a>.',
  ]) assert.ok(one.includes(part), part)
  assert.equal(one.match(/class="footnote-ref"/g)?.length, 2)
  assert.ok(files.get('authors.html')!.includes('Wrote <a href="https://example.com/">an example</a>.'))
  assert.ok(files.get('authors.ttl') === undefined || files.get('authors.ttl')!.includes('"Wrote [an example][link:example]."@en'))

  /* With their addresses, for other readers of Markdown */
  assert.ok(files.get('one.md')!.trimEnd().endsWith('[^2]: Second.\n\n[link:example]: https://example.com/\n[help]: https://example.org/help\n[link:second]: https://example.org/two'), files.get('one.md'))

  /* A default reference that only Markdown names is one of the site's */
  assert.ok(render(await siteWith(t, { 'page/one.md': '---\ntitle: One\n---\n\n[][link:mit-license]\n' })).get('one.html')!.includes('<a href="https://opensource.org/license/mit">MIT License</a>'))
})

test('has a page for bookmarks', async (t) => {
  const files = render(await siteWith(t))
  assert.match(files.get('bookmarks.html')!, /<h1>Bookmarks<\/h1>[\s\S]*<p>Bookmarking uses[\s\S]*<page-bookmark-list pages="/)
  assert.ok(files.get('bookmarks.html')!.includes('{&quot;url&quot;:&quot;/one&quot;,&quot;name&quot;:&quot;One&quot;,&quot;type&quot;:&quot;Article&quot;,&quot;date&quot;:&quot;2026-01-01&quot;}'))
  assert.ok(!files.get('bookmarks.html')!.includes('{&quot;url&quot;:&quot;/404&quot;'))
  assert.ok(!files.get('bookmarks.html')!.includes('data-pagefind-body'))
  assert.ok(!files.get('sitemap.xml')!.includes('/bookmarks'))
})

test('has a button to bookmark each page, but not the bookmarks or a missing one', async (t) => {
  const files = render(await siteWith(t, { 'page/one.md': '---\ntype: Article\ntitle: One & only\ndateIssued: 2026-01-01\n---\n' }))
  assert.match(files.get('help.html')!, /<page-bookmark url="\/help" name="Help"><\/page-bookmark>/)
  assert.match(files.get('one.html')!, /<page-bookmark url="\/one" name="One &amp; only"><\/page-bookmark>/)
  for (const name of ['404.html', 'bookmarks.html']) assert.doesNotMatch(files.get(name)!, /<page-bookmark /)
})

test('has the Open Graph properties of articles, and of no other page', async (t) => {
  const files = render(await siteWith(t, {
    ...collectionPage('author', '/authors', 'dateIssued: 2026-01-01\n'),
    'page/one.md': '---\ntype: Article\ntitle: One\ndateIssued: 2026-01-01\ntag: [Ink, A & B]\n---\n',
  }))
  const properties = (name: string) => [...files.get(name)!.matchAll(/<meta property="article:(.*?)" content="(.*?)"/g)].map(([, property, content]) => [property, content])
  assert.deepEqual(properties('one.html'), [
    ['published_time', '2026-01-01'],
    ['author', 'https://example.org/authors#ada'],
    ['tag', 'A &amp; B'],
    ['tag', 'Ink'],
  ])
  assert.deepEqual(properties('authors.html'), [])
})

test('gives the homepage the title, description and image of the site', async (t) => {
  const config = 'title: Test site\ndescription: A site for tests.\nurl: https://example.org\nimage: /img/site.png\nimageDescription: The site\n'
  const home = (frontMatter = '') => `---\ntype: Page\ntitle: Welcome\nurl: /\n${frontMatter}---\n`
  const properties = (files: Map<string, string>, name: string) => Object.fromEntries([...files.get(name)!.matchAll(/<meta property="og:(title|description|image|image:alt)" content="(.*?)"/g)]
    .map(([, property, content]) => [property, content]))

  const files = render(await siteWith(t, { 'site.yml': config, 'page/index.md': home() }))
  assert.match(files.get('index.html')!, /<title>Test site<\/title>/)
  assert.deepEqual(properties(files, 'index.html'),
    { title: 'Test site', description: 'A site for tests.', image: 'https://example.org/img/site.png', 'image:alt': 'The site' })
  assert.deepEqual(properties(files, 'one.html'), { title: 'One - Test site', description: '' })

  const own = render(await siteWith(t, { 'site.yml': config, 'page/index.md': home('description: Hello.\nimage: /img/home.png\n') }))
  assert.deepEqual(properties(own, 'index.html'), { title: 'Test site', description: 'Hello.', image: 'https://example.org/img/home.png' })
})

test('leaves out pages with a date in the future, and what refers to them, but in dev', async (t) => {
  const files = {
    'site.yml': 'title: Test site\nurl: https://example.org\nheaderNavigation: [link:later, /two]\n',
    'data/reference.yml': 'later:\n  target: /later\n  icon: /later.svg\n',
    'data/page-series.yml': 'examples:\n  title: Examples\n  page: [/later, /one]\n',
    'page/later.md': '---\ntype: Article\ntitle: Later\ndateIssued: 2999-01-01\n---\n',
    'page/one.md': '---\ntype: Article\ntitle: One\ndateIssued: 2026-01-01\nbreadcrumb: [/later]\nrelated: [/later, /two]\n---\n',
  }
  const loaded = await siteWith(t, files)
  const { site, unpublished } = loaded
  assert.deepEqual(unpublished.map(({ url }) => url), ['/later'])
  assert.deepEqual([...site.page('/one')!.series].map((item) => item.positionOf(site.page('/one')!)), [1])
  const prod = render(loaded)
  assert.ok(!prod.has('later.html'))
  for (const [name, content] of prod) assert.doesNotMatch(content, /later/i, name)

  const dev = render(await siteWith(t, files, 'dev'))
  for (const name of ['later.html', 'one.html', 'articles.html', 'feed.xml', 'sitemap.xml']) assert.match(dev.get(name)!, /\/later/, name)
})

test('publishes pages between the dates that they give, unless they say whether they are', async (t) => {
  const given: Record<string, string> = {
    started: 'publishStartDate: 2020-01-01', ending: 'publishEndDate: 2999-01-01T10:00Z',
    later: 'publishStartDate: 2999-01-01', over: 'publishStartDate: 2020-01-01\npublishEndDate: 2020-01-02',
    /* When it starts comes before when it was issued */
    sooner: 'dateIssued: 2999-01-01\npublishStartDate: 2020-01-01',
    anyway: 'isPublished: true\npublishEndDate: 2020-01-01', never: 'isPublished: false\npublishStartDate: 2020-01-01',
  }
  const files = Object.fromEntries(Object.entries(given).map(([name, dates]) => [`page/${name}.md`, `---\ntitle: ${name}\n${dates}\n---\n`]))
  const reasons = async (mode: 'dev' | 'prod') => Object.fromEntries((await siteWith(t, files, mode)).unpublished.map(({ reason, url }) => [url, reason]))
  assert.deepEqual(await reasons('prod'), {
    '/later': 'its publishStartDate, 2999-01-01, is in the future', '/never': 'isPublished is false', '/over': 'its publishEndDate, 2020-01-02, has passed',
  })
  assert.deepEqual(await reasons('dev'), { '/never': 'isPublished is false' })
})

test('leaves out pages with isPublished: false, even in dev', async (t) => {
  const site = await siteWith(t, {
    'site.yml': 'title: Test site\nurl: https://example.org\npageDefaults: { override: { targetClass: Documentation, isPublished: false } }\n',
    'data/page.yml': '/feed.xml: { isPublished: false }\n/robots.txt: { isPublished: false }\n',
    'page/404.md': '---\ntype: Page\ntitle: Lost\nisPublished: false\n---\n',
    ...collectionPage('page-series', '/series', 'isPublished: false\n'),
    'page/one.md': '---\ntype: Article\ntitle: One\nisPublished: false\n---\n',
    'page/two.md': '---\ntype: Article\ntitle: Two\nrelated: [/one, /help]\n---\n',
  }, 'dev')
  const files = render(site)
  assert.deepEqual(pageFiles(files).sort(), ['articles.html', 'authors.html', 'bookmarks.html', 'index.html', 'offline.html', 'sitemap.xml', 'two.html'])
  assert.doesNotMatch([...files.values()].join(''), /\/(one|help|series|feed\.xml)\b/)
})

test('lists what each author is the author of on the authors page', async (t) => {
  const files = render(await siteWith(t, {
    'data/author.yml': 'ada: { authorName: Ada }\nbob: { authorName: Bob }\n',
    'page/one.md': '---\ntitle: One\nauthor: ada\ncontribution: { author: bob, description: Review }\n---\n',
    'page/help.md': '---\ntype: Documentation\ntitle: Help\nauthor: bob\n---\n',
  }))
  const [, ada, bob] = files.get('authors.html')!.replace(/>\s+</g, '><').split('<section class="author"')
  assert.match(ada!, /<h3>Articles<\/h3><ul><li><a href="\/one">One<\/a><\/li><\/ul><\/section>/)
  assert.match(bob!, /<h3>Pages<\/h3><ul><li><a href="\/help">Help<\/a><\/li><\/ul><h3>Contributions<\/h3><ul><li><a href="\/one">One<\/a>: Review<\/li><\/ul>/)
})

test('shows every author of a page and of the site, in the order of their names', async (t) => {
  const files = render(await siteWith(t, {
    'site.yml': 'title: Test site\nurl: https://example.org\nauthor: [ada, eve]\n',
    'data/author.yml': 'ada: { authorName: Ada }\nbob: { authorName: Bob }\neve: { authorName: Eve }\n',
    'page/one.md': '---\ntitle: One\nauthor: [bob, ada]\ndateIssued: 2026-01-01\n---\n',
    'page/two.md': '---\ntitle: Two\n---\n',
  }))
  const link = (id: string, name: string) => `<a href="/authors#${id}" rel="author">${name}</a>`
  const one = files.get('one.html')!
  assert.ok(one.includes(`<dt>Authors</dt><dd data-pagefind-filter="author">${link('ada', 'Ada')}</dd><dd data-pagefind-filter="author">${link('bob', 'Bob')}</dd>`))
  assert.deepEqual([...one.matchAll(/article:author" content="[^#]*#(\w+)"/g)].map((match) => match[1]), ['ada', 'bob'])
  assert.ok(files.get('articles.html')!.includes(`By ${link('ada', 'Ada')}, ${link('bob', 'Bob')}`))
  assert.deepEqual([...files.get('feed.xml')!.matchAll(/<name>(\w+)<\/name>/g)].map((match) => match[1]), ['Ada', 'Eve', 'Ada', 'Bob'])

  const nodes = (name: string) => JSON.parse(/<script type="application\/ld\+json">([^<]*)/.exec(files.get(name)!)![1]!)['@graph'] as Record<string, unknown>[]
  const ids = (...names: string[]) => names.map((name) => ({ '@id': `urn:link:example:author:${name}` }))
  const find = (name: string, type: string) => nodes(name).filter((node) => node['@type'] === type)
  assert.deepEqual(find('one.html', 'TechArticle')[0]?.author, ids('ada', 'bob'))
  assert.deepEqual(find('one.html', 'WebSite')[0]?.publisher, ids('ada', 'eve'))
  assert.deepEqual(find('one.html', 'Person').map(({ name }) => name), ['Ada', 'Eve', 'Bob'])
  assert.deepEqual(find('two.html', 'TechArticle')[0]?.author, ids('ada', 'eve'))
})

test('shows titles in the language of each page, or else the closest', async (t) => {
  const files = render(await siteWith(t, {
    'site.yml': 'title: { en: Test, fr: Essai }\nurl: https://example.org\nauthor: ada\npageDefaults: { language: en-GB }\n',
    'page/one.md': '---\ntitle: { fr: Un, en: One }\ndateIssued: 2026-01-01\n---\n',
    'page/two.md': '---\ntitle: { en: Two, fr: Deux }\nlanguage: fr-CA\n---\n',
    'page/help.md': '---\ntitle: { pt: Ajuda, es: Ayuda }\nlanguage: de\n---\n',
  }))
  const titleOf = (name: string) => /<title>([^<]*)</.exec(files.get(name)!)?.[1]
  assert.deepEqual(['index.html', 'one.html', 'two.html', 'help.html', 'feed.xml'].map(titleOf), ['Test', 'One - Test', 'Deux - Essai', 'Ayuda - Test', 'Test'])
  /* A link has the title that suits the page it is in, wherever it leads */
  assert.ok(files.get('articles.html')!.includes('<a href="/two">Two</a>'))
})

test('shows descriptions in the language of each page', async (t) => {
  const files = render(await siteWith(t, {
    'site.yml': 'title: Test\ndescription: { en: Site, fr: Carnet }\nimage: /a.png\nimageDescription: { en: Picture, fr: Photo }\nurl: https://example.org\npageDefaults: { language: en }\n',
    'page/one.md': '---\ntitle: One\ndescription: { fr: Un, en: First }\nimage: /b.png\nimageDescription: { fr: Dessin, en: Drawing }\n---\n',
    'page/two.md': '---\ntitle: Two\nlanguage: fr\n---\n',
  }))
  const metadata = (name: string) => ['name="description"', 'property="og:image:alt"'].map((key) => new RegExp(`<meta ${key} content="([^"]*)"`).exec(files.get(name)!)?.[1])
  assert.deepEqual(['index.html', 'one.html'].map(metadata), [['Site', 'Picture'], ['First', 'Drawing']])
  assert.match(files.get('one.html')!, /"description": "Site"/)
  assert.match(files.get('two.html')!, /"description": "Carnet"/)
  assert.match(files.get('feed.xml')!, /<subtitle>Site<\/subtitle>/)
})

test('has the default configuration, each property of which a site can replace or remove', async (t) => {
  const site = (properties: string) => siteWith(t, { 'site.yml': `url: https://example.org\n${properties}\n` })
  const stylesheets = (html: string) => [...html.matchAll(/<link rel="stylesheet" href="([^"]*)" \/>/g)].map((match) => match[1])

  const byDefault = render(await site(''))
  assert.match(byDefault.get('index.html')!, /<title>Untitled site<\/title>/)
  assert.match(byDefault.get('index.html')!, /<meta name="description" content="This site has no description yet\."/)
  assert.deepEqual(stylesheets(byDefault.get('one.html')!), ['/css/styles.css'])

  const loaded = await site('title: Own\ndescription:\nstylesheet: [/css/styles.css, /own.css]')
  const { site: own } = loaded
  assert.deepEqual([own.title, own.description].map((texts) => [...texts.values()]), [['Own'], []])
  assert.deepEqual(stylesheets(render(loaded).get('one.html')!), ['/css/styles.css', '/own.css'])
  assert.deepEqual(stylesheets(render(await site('stylesheet:')).get('one.html')!), [])
})

test('has nojs on the body, which a script before everything else in it removes', async (t) => {
  const files = render(await siteWith(t))
  for (const name of ['one.html', 'index.html', '404.html']) assert.match(files.get(name)!, /<body id="body" class="[a-z]+ nojs">\s*<script>document\.body\.classList\.remove\('nojs'\)<\/script>\s*<header/, name)
})

test('is a web app, unless the site does without', async (t) => {
  const files = render(await siteWith(t))
  const page = files.get('one.html')!
  assert.match(page, /<link rel="manifest" href="\/manifest\.json">/)
  assert.match(page, /<script>navigator\.serviceWorker\?\.register\('\/service-worker\.js'\)<\/script>/)
  const { icons, name, start_url, theme_color } = JSON.parse(files.get('manifest.json')!)
  assert.deepEqual({ icons, name, start_url, theme_color }, { icons: [{ src: '/icon/favicon.svg', type: 'image/svg+xml', sizes: 'any' }], name: 'Test site', start_url: '/', theme_color: '#000' })

  const worker = files.get('service-worker.js')!
  assert.doesNotThrow(() => new Script(worker))
  const saved: string[] = JSON.parse(/const URLS = (\[[^\]]*\])/.exec(worker)![1]!)
  for (const url of ['/', '/offline', '/css/styles.css', '/js/site-nav.js', '/js/lit-core.min.js', '/icon/favicon.svg']) assert.ok(saved.includes(url), url)
  assert.ok(!saved.includes('/service-worker.js'))
  assert.ok(files.has('offline.html') && !files.get('sitemap.xml')!.includes('/offline') && !files.get('bookmarks.html')!.includes('/offline'))
  assert.ok(!files.get('offline.html')!.includes('<page-bookmark'))

  const without = render(await siteWith(t, { 'data/asset.yml': '/manifest.json:\n/service-worker.js:\n' }))
  assert.ok(!without.has('manifest.json') && !without.has('service-worker.js'))
  assert.doesNotMatch(without.get('one.html')!, /rel="manifest"|serviceWorker/)
})

test('has a default favicon in the color of the site', async (t) => {
  const icon = async (properties: string) => render(await siteWith(t, { 'site.yml': `url: https://example.org\n${properties}\n` })).get('icon/favicon.svg')
  assert.match((await icon('themeColor: "#0f4b69"'))!, /^<svg [^>]*id="root"><!--.*--><circle [^>]*fill="#0f4b69"\/><path fill="white" [^>]*\/><\/svg>\n$/)
  assert.match((await icon(''))!, /fill="rgb\(28, 63, 73\)"/)
})

test('links from the 404 page to those that the site has', async (t) => {
  const links = async (files: Record<string, string>) => [...(/<article[^]*<\/main>/.exec(render(await siteWith(t, files)).get('404.html')!)?.[0] ?? '').matchAll(/<a href="([^"]*)">([^<]*)</g)].map(([, url, title]) => [url, title])
  assert.deepEqual(await links({}), [['/articles', 'Articles'], ['/', 'Home']])
  assert.deepEqual(await links(collectionPage('article', '/writing')), [['/', 'Home']])
  assert.deepEqual(await links({ 'data/collection.yml': 'article:\n' }), [['/', 'Home']])
  assert.deepEqual(await links({ 'site.yml': 'url: https://example.org\npageDefaults: { override: { targetNode: /404, related: /two } }\n' }), [['/two', 'Two']])
})

test('links to a collection, by its name, as to the page that shows it', async (t) => {
  const files = render(await siteWith(t, {
    'site.yml': 'title: Test\nurl: https://example.org\nauthor: ada\nheaderNavigation: [documentation, page-series, gig]\npageDefaults: { language: en }\n',
    'data/collection.yml': 'gig: { title: Gigs, memberType: Article, icon: /one.svg }\n',
    'data/page-series.yml': 'examples: { title: Examples, page: [/one] }\n',
    'page/gigs.md': '---\ntype: CollectionPage\ntitle: All the gigs\ncollection: gig\n---\n',
    'page/documentation.md': '---\ntitle: The page itself\n---\n',
  }))
  const [, navigation = ''] = /<nav class="nav"[^>]*>([\s\S]*?)<\/nav>/.exec(files.get('one.html')!) ?? []
  assert.deepEqual([...navigation.matchAll(/<a href="([^"]*)">([^<]*)</g)].map(([, url, title]) => [url, title]),
    /* A page comes first */
    [['/documentation', 'The page itself'], ['/series', 'Series'], ['/gigs', 'Gigs']])
})
