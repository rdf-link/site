import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { render } from '../src/build/render.ts'
import { siteWith } from './fixture.ts'

/* The names of the files, without the default icons, which every site has */
const pageFiles = (files: Map<string, string>) => [...files.keys()].filter((name) => !name.startsWith('icon/'))

test('writes a file for each page, the feed, robots.txt and the sitemap', async (t) => {
  const files = render(await siteWith(t, { 'page/index.md': '---\ntype: Page\ntitle: Home\nurl: /\n---\n' }))
  assert.deepEqual(pageFiles(files).sort(),
    ['404.html', 'articles.html', 'authors.html', 'bookmarks.html', 'feed.xml', 'help.html', 'index.html', 'one.html', 'robots.txt', 'series.html', 'sitemap.xml', 'two.html'])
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
  assert.ok(files.get('articles.html')!.includes('<li><a href="/articles?tag=Ink%20%26%20pen">Ink &amp; pen</a></li>'))
  assert.ok(files.get('one.html')!.includes('<li data-pagefind-filter="tag"><a href="/articles?tag=Ink%20%26%20pen">Ink &amp; pen</a></li>'))
})

/* What is in the article element of the 404 page */
const notFound = (files: Map<string, string>) => /<article>([\s\S]*)<\/article>/.exec(files.get('404.html')!)![1]!

test('has a page for missing addresses by default', async (t) => {
  const files = render(await siteWith(t, { 'page/index.md': '---\ntype: Page\ntitle: Test site\nurl: /\n---\n' }))
  assert.match(notFound(files), /<h1>Page not found<\/h1>[\s\S]*<p>There is no page at this address\./)
  assert.deepEqual([...notFound(files).matchAll(/<a href="(.*?)">(.*?)<\/a>/g)].map(([, url, title]) => [url, title]), [['/', 'Home']])
  assert.ok(!notFound(files).includes('page-links'))
  assert.ok(!files.get('404.html')!.includes('data-pagefind-body'))
  assert.ok(!files.get('sitemap.xml')!.includes('/404'))
})

test('takes the properties of a page for missing addresses', async (t) => {
  const site = await siteWith(t, { 'config.md': `---
title: Test site
url: https://example.org
notFoundPage:
  title: Lost & found
  description:
  related: [/one, example]
  language: fr
  image: /img/lost.png
---
` })
  const files = render(site)
  assert.equal(site.notFoundPage.url, '/404')
  assert.match(notFound(files), /<h1>Lost &amp; found<\/h1>/)
  assert.ok(!notFound(files).includes('<p>'))
  assert.deepEqual([...notFound(files).matchAll(/<a href="(.*?)"/g)].map((match) => match[1]), ['/one', 'https://example.com/'])
  assert.match(files.get('404.html')!, /<html lang="fr">[\s\S]*og:image" content="https:\/\/example\.org\/img\/lost\.png"/)
})

test('has the feed that the site describes, or neither it nor robots.txt when left empty', async (t) => {
  const siteWithConfig = (properties: string) => siteWith(t, {
    'config.md': `---\ntitle: Test site\nurl: https://example.org\n${properties}\n---\n`,
    'page/help.md': '---\ntype: Documentation\ntitle: Help\ndateIssued: 2026-01-03\n---\n',
    'page/two.md': '---\ntype: Article\ntitle: Two\ndateIssued: 2026-01-02\ninFeed: false\n---\n',
  })
  const listed = (feed: string) => [...feed.matchAll(/<id>(.*)<\/id>/g)].map((match) => match[1]).slice(1)

  assert.deepEqual(listed(render(await siteWithConfig('')).get('feed.xml')!), ['https://example.org/one'])

  const site = await siteWithConfig('feed: { url: /blog/atom.xml, title: News, description: What is new., memberType: [Article, Documentation] }')
  assert.equal(site.reference('/blog/atom.xml')?.title, 'News')
  assert.equal(site.collectionUrl('Article'), '/articles')
  const files = render(site)
  const feed = files.get('blog/atom.xml')!
  assert.deepEqual(listed(feed), ['https://example.org/help', 'https://example.org/one'])
  assert.match(feed, /<subtitle>What is new\.<\/subtitle>/)
  assert.match(feed, /<link href="https:\/\/example\.org\/blog\/atom\.xml" rel="self"/)
  assert.match(files.get('one.html')!, /rel="alternate" href="https:\/\/example\.org\/blog\/atom\.xml"/)
  for (const name of ['sitemap.xml', 'bookmarks.html']) assert.doesNotMatch(files.get(name)!, /robots\.txt|<loc>[^<]*atom\.xml|&quot;\/blog/)

  const without = render(await siteWithConfig('feed:\nrobots:'))
  assert.ok(!without.has('feed.xml') && !without.has('robots.txt'))
  assert.doesNotMatch(without.get('one.html')!, /application\/atom\+xml/)
})

test('opens the site to every crawler but those disallowed', async (t) => {
  const sitemap = 'Sitemap: https://example.org/sitemap.xml\n'
  assert.equal(render(await siteWith(t)).get('robots.txt'), `User-agent: *\nAllow: /\n\n${sitemap}`)
  const config = (names: string) => `---\ntitle: Test site\nurl: https://example.org\ndisallowedUserAgent: ${names}\n---\n`
  assert.equal(render(await siteWith(t, { 'config.md': config('[GPTBot, CCBot]') })).get('robots.txt'),
    `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\n${sitemap}`)
  assert.match(render(await siteWith(t, { 'config.md': config('GPTBot') })).get('robots.txt')!, /\nUser-agent: GPTBot\nDisallow: \/\n/)
})

/* An article with an author, a tag and a series, on a site with the collections given */
const withCollections = async (t: TestContext, collections: string) => render(await siteWith(t, {
  'data/page-collection.yml': collections,
  'data/page-series.yml': 'examples:\n  title: Examples\n  page: /one\n',
  'page/one.md': '---\ntype: Article\ntitle: One\nauthor: ada\ntag: Ink\ndateIssued: 2026-01-01\n---\n',
}))

test('links to the pages that list articles, authors and series wherever they are', async (t) => {
  const files = await withCollections(t, `
article: { title: Articles, url: /writing, memberType: Article }
author: { title: Authors, url: /people, memberType: Author }
page-series: { title: Series, url: /sets, memberType: PageSeries }
`)
  const page = files.get('one.html')!
  assert.match(page, /<dd data-pagefind-filter="author"><a href="\/people#ada" rel="author">Ada<\/a>/)
  assert.match(page, /<li data-pagefind-filter="tag"><a href="\/writing\?tag=Ink">Ink<\/a><\/li>/)
  assert.match(page, /<h2 id="page-series-title"><span>Series<\/span> <a href="\/sets#examples">Examples<\/a>/)
  assert.match(files.get('writing.html')!, /href="\/writing\?tag=Ink"/)
  assert.match(files.get('feed.xml')!, /<uri>https:\/\/example\.org\/people#ada<\/uri>/)
  assert.doesNotMatch([...files.values()].join(''), /\/(articles|authors|series)\b/)
})

test('leaves out the links to those pages when a site has none', async (t) => {
  const files = await withCollections(t, 'article:\nauthor:\npage-series:\n')
  const page = files.get('one.html')!
  assert.match(page, /<dt>Author<\/dt><dd data-pagefind-filter="author">Ada<\/dd>/)
  assert.match(page, /<li data-pagefind-filter="tag"><span>Ink<\/span><\/li>/)
  assert.match(page, /<span>Series<\/span> Examples<\/h2>/)
  assert.doesNotMatch(page, /undefined/)
  assert.match(page, /"@id": "https:\/\/example\.org\/#author-ada"/)
  assert.doesNotMatch(files.get('feed.xml')!, /<uri>/)
})

test('has the icons of the site when it sets them', async (t) => {
  assert.doesNotMatch(render(await siteWith(t)).get('one.html')!, /rel="(icon|apple-touch-icon)"/)
  const page = render(await siteWith(t, { 'config.md': '---\ntitle: Test site\nurl: https://example.org\nfavicon: /a.ico\ntouchIcon: /b.png\n---\n' })).get('one.html')!
  assert.match(page, /<link rel="icon" href="\/a\.ico">\s+<link rel="apple-touch-icon" sizes="180x180" href="\/b\.png">/)
})

test('writes the colophon, series, tags and links of an article in the page itself', async (t) => {
  const page = render(await siteWith(t, {
    'data/page-series.yml': 'examples:\n  title: Examples\n  page: [/two, /one, /help]\n',
    'page/one.md': `---
type: Article
title: One & only
author: ada
parent: [/articles]
tag: Ink & pen
dateIssued: 2026-01-01
dateModified: 2026-01-02T10:00:00Z
version: "1.1"
priorVersion: { version: "1.0", url: /two }
related: example
---
` })).get('one.html')!.replace(/>\s+</g, '><')
  for (const part of [
    '<ol><li><a href="/">Home</a><span class="separator" aria-hidden="true">/</span></li><li><a href="/articles">Articles</a><span class="separator" aria-hidden="true">/</span></li><li><span aria-current="page">One &amp; only</span></li></ol>',
    '<dt>Author</dt><dd data-pagefind-filter="author"><a href="/authors#ada" rel="author">Ada</a></dd>',
    '<dt>Published</dt><dd data-pagefind-filter="dateIssued:2026-01-01"><time datetime="2026-01-01">1 January 2026</time></dd>',
    '<dt>Updated</dt><dd data-pagefind-filter="dateModified:2026-01-02"><time datetime="2026-01-02T10:00:00Z">2 January 2026, 10:00 +00:00</time></dd>',
    '<dt>Version</dt><dd data-pagefind-filter="version">1.1</dd><dt>Status</dt><dd data-pagefind-filter="status">Draft</dd>',
    '<dt>Series</dt><dd><a href="#page-series" data-pagefind-filter="series">Examples</a>, part 2 of 3</dd>',
    '<dt>Prior versions</dt><dd><a href="/two" data-pagefind-filter="priorVersion">1.0</a></dd>',
    '<li data-pagefind-filter="tag"><a href="/articles?tag=Ink%20%26%20pen">Ink &amp; pen</a></li>',
    '<li><a href="/two">Two</a></li><li><span aria-current="page">One &amp; only</span></li><li><a href="/help">Help</a></li>',
    '<a href="/two" rel="prev"><span>Previous</span> Two</a><a class="next" href="/help" rel="next"><span>Next</span> Help</a>',
    '<li><a href="https://example.com/">Example</a></li>',
  ]) assert.ok(page.includes(part), part)
})

test('has the filters of the site in the search window, with values in articles', async (t) => {
  const config = (more: string) => `---\ntitle: Test site\nurl: https://example.org\nheaderNavigation: [/articles]\n${more}---\n`
  const page = render(await siteWith(t, {
    'config.md': config('searchFilter: [type, tag, author, dateIssued]\n'),
    'page/one.md': '---\ntype: Article\ntitle: One\nauthor: ada\ntag: Ink\ndateIssued: 2026-01-01\n---\n',
  })).get('one.html')!
  assert.deepEqual([...page.matchAll(/<pagefind-filter-dropdown filter="(.*?)" label="(.*?)"/g)].map(([, name, label]) => [name, label]),
    [['type', 'Type'], ['tag', 'Tag'], ['author', 'Author'], ['dateIssued', 'Published']])
  for (const value of ['type:Article"', 'tag"', 'author"', 'dateIssued:2026-01-01"']) assert.ok(page.includes(`data-pagefind-filter="${value}`), value)

  const without = render(await siteWith(t, { 'config.md': config('') })).get('one.html')!
  assert.match(without, /<pagefind-modal>/)
  assert.doesNotMatch(without, /search-filters/)
  await assert.rejects(siteWith(t, { 'config.md': config('searchFilter: [colour]\n') }), /searchFilter must be one of author, dateIssued/)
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
    'data/page-collection.yml': 'author:\n  title: Authors\n  url: /authors\n  memberType: Author\n  dateIssued: 2026-01-01\n',
    'page/one.md': '---\ntype: Article\ntitle: One\ndateIssued: 2026-01-01\ntag: [Ink, A & B]\n---\n',
  }))
  const properties = (name: string) => [...files.get(name)!.matchAll(/<meta property="article:(.*?)" content="(.*?)"/g)].map(([, property, content]) => [property, content])
  assert.deepEqual(properties('one.html'), [
    ['published_time', '2026-01-01'],
    ['author', 'https://example.org/authors#ada'],
    ['tag', 'Ink'],
    ['tag', 'A &amp; B'],
  ])
  assert.deepEqual(properties('authors.html'), [])
})

test('gives the homepage the title, description and image of the site', async (t) => {
  const config = '---\ntitle: Test site\ndescription: A site for tests.\nurl: https://example.org\nimage: /img/site.png\nimageDescription: The site\n---\n'
  const home = (frontMatter = '') => `---\ntype: Page\ntitle: Welcome\nurl: /\n${frontMatter}---\n`
  const properties = (files: Map<string, string>, name: string) => Object.fromEntries([...files.get(name)!.matchAll(/<meta property="og:(title|description|image|image:alt)" content="(.*?)"/g)]
    .map(([, property, content]) => [property, content]))

  const files = render(await siteWith(t, { 'config.md': config, 'page/index.md': home() }))
  assert.match(files.get('index.html')!, /<title>Test site<\/title>/)
  assert.deepEqual(properties(files, 'index.html'),
    { title: 'Test site', description: 'A site for tests.', image: 'https://example.org/img/site.png', 'image:alt': 'The site' })
  assert.deepEqual(properties(files, 'one.html'), { title: 'One - Test site', description: '' })

  const own = render(await siteWith(t, { 'config.md': config, 'page/index.md': home('description: Hello.\nimage: /img/home.png\n') }))
  assert.deepEqual(properties(own, 'index.html'), { title: 'Test site', description: 'Hello.', image: 'https://example.org/img/home.png' })
})

test('leaves out pages with a date in the future, and what refers to them, but in dev', async (t) => {
  const files = {
    'config.md': '---\ntitle: Test site\nurl: https://example.org\nheaderNavigation: [/later, /two]\n---\n',
    'data/link.yml': 'later:\n  url: /later\n  icon: /later.svg\n',
    'data/page-series.yml': 'examples:\n  title: Examples\n  page: [/later, /one]\n',
    'page/later.md': '---\ntype: Article\ntitle: Later\ndateIssued: 2999-01-01\n---\n',
    'page/one.md': '---\ntype: Article\ntitle: One\ndateIssued: 2026-01-01\nparent: [/later]\nrelated: [/later, /two]\n---\n',
  }
  const site = await siteWith(t, files)
  assert.deepEqual(site.unpublished.map(({ url }) => url), ['/later'])
  assert.equal(site.seriesOf(site.page('/one')!)?.position, 1)
  const prod = render(site)
  assert.ok(!prod.has('later.html'))
  for (const [name, content] of prod) assert.doesNotMatch(content, /later/i, name)

  const dev = render(await siteWith(t, files, 'dev'))
  for (const name of ['later.html', 'one.html', 'articles.html', 'feed.xml', 'sitemap.xml']) assert.match(dev.get(name)!, /\/later/, name)
})

test('leaves out pages with published: false, even in dev', async (t) => {
  const site = await siteWith(t, {
    'config.md': '---\ntitle: Test site\nurl: https://example.org\nfeed: { published: false }\nrobots: { published: false }\nnotFoundPage: { published: false }\ndefaults: [{ pageType: Documentation, published: false }]\n---\n',
    'data/page-collection.yml': 'page-series: { published: false }\n',
    'page/one.md': '---\ntype: Article\ntitle: One\npublished: false\n---\n',
    'page/two.md': '---\ntype: Article\ntitle: Two\nrelated: [/one, /help]\n---\n',
  }, 'dev')
  const files = render(site)
  assert.deepEqual(pageFiles(files).sort(), ['articles.html', 'authors.html', 'bookmarks.html', 'sitemap.xml', 'two.html'])
  assert.doesNotMatch([...files.values()].join(''), /\/(one|help|series|feed\.xml)\b/)
})

test('has the icons of the default links', async (t) => {
  const site = await siteWith(t, { 'config.md': '---\ntitle: Test site\nurl: https://example.org\nrepository: https://github.com/example/site\n---\n' })
  const files = render(site)
  const icons = Object.values(site.links).flatMap(({ icon }) => icon ?? [])
  assert.equal(icons.length, 5)
  for (const icon of icons) assert.match(files.get(icon.slice(1).replace('#root', '')) ?? '', /^<svg xmlns="[^"]+" [^>]*id="root">.*<path d="M[^"]+"\/><\/svg>\n$/, icon)
})
