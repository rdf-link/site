import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse, stringify } from 'yaml'
import { Parser, Store } from 'n3'
import { preferredType } from '../src/utils/negotiation.ts'
import { render } from '../src/mod.ts'
import { siteWith } from './fixture.ts'

const FILE = 'https://ns.rdf.link/file/'
const PAGE = 'https://ns.rdf.link/page/'
const RESOURCE = 'https://ns.rdf.link/resource/'
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const SITE = 'https://ns.rdf.link/site/'
const XSD = 'http://www.w3.org/2001/XMLSchema#'
const ONE = 'https://example.org/one'

const FILES = {
  'site.yml': 'title: { en: Test, fr: Essai }\nurl: https://example.org\nauthor: ada\nlogo: /a.svg\nheaderNavigation: [link:two, link:articles]\nsearchFilter: [type, tag]\npageDefaults: { language: en, status: Draft, format: [html, ttl], override: { targetClass: Article, outlineMinLevel: 2 } }\n',
  'data/author.yml': 'ada:\n  authorName: Ada\n  authorBio: Wrote *programs*.\nbob:\n  authorName: Bob\n',
  'data/collection.yml': 'gig: { title: Gigs, memberType: Gig }\n',
  'data/gig.yml': 'launch: { title: Launch, startDate: 2027-03-04T18:00Z, seats: 20, page: [/two, /later] }\n',
  'data/reference.yml': 'example: { title: Example, target: https://example.com/, tag: Pen }\ntwo: { target: /two, icon: /one.svg }\n',
  'data/page-series.yml': 'examples: { title: Examples, page: [/two, /one] }\n',
  'model/gig.yml': 'class: https://schema.org/Event\nsubClassOf: [Describable, Identifiable]\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date }\n  seats: { path: https://example.com/seats, datatype: Integer }\n  page: { path: https://example.com/page, class: Page }\n',
  'model/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  recipeYield: { path: https://schema.org/recipeYield, datatype: Text }\n',
  'page/cake.md': '---\ntype: Recipe\ntitle: Cake\nrecipeYield: For 8\n---\n',
  'page/gigs.md': '---\ntype: CollectionPage\ntitle: Gigs\ncollection: gig\npageSize: 5\n---\n',
  'page/later.md': '---\ntitle: Later\nisPublished: false\n---\n',
  'page/one.md': `---
title: { en: '"One" \\ <two>', fr: Un }
author: bob
contribution: { author: ada, description: Review }
dateIssued: 2026-01-01
dateModified: 2026-01-02T10:00+01:00
language: fr
outlineMinLevel:
breadcrumb: [link:articles, link:two]
image: /img/one.jpg
priorVersion: [{ versionNumber: "0.9", url: https://example.com/one }, /two]
related: [link:example, link:two, /later]
tag: [Pen, Ink]
translation: { language: en, url: https://example.com/en }
---
`,
}

/* A file, read again as RDF */
function graphOf(files: Map<string, string>, name: string) {
  const store = new Store(new Parser().parse(files.get(name)!))
  const objects = (subject: string, predicate: string) => store.getObjects(subject, predicate, null)
  const values = (subject: string, predicate: string) => objects(subject, predicate).map(({ value }) => value)
  const list = (subject: string, predicate: string) => {
    const lists = store.extractLists()
    return objects(subject, predicate).flatMap(({ value }) => lists[value] ?? []).map(({ value }) => value)
  }
  const typed = (type: string) => store.getSubjects(`${RDF}type`, type, null).map(({ value }) => value)
  return { store, objects, values, list, typed }
}

test('has tags as things, one for each subject, whatever a page calls it', async (t) => {
  const page = (language: string, tag: string) => `---\ntitle: A\nlanguage: ${language}\ntag: ${tag}\n---\n`
  const files = render(await siteWith(t, {
    'site.yml': 'title: Test\nurl: https://example.org\nauthor: ada\npageDefaults: { format: [html, ttl], language: en }\n',
    'data/tag.yml': 'ink: { title: { en: Ink, fr: Encre }, description: What pens write with }\n',
    'page/one.md': page('en', '[Ink, Pens & paper, C#]'),
    'page/two.md': page('fr', '[Encre, pens & paper, C++]'),
    'page/help.md': page('en', 'ink'),
  }))
  const tag = (name: string) => `urn:link:example:tag:${name}`
  const tagsOf = (name: string) => graphOf(files, `${name}.ttl`).values(`https://example.org/${name}`, `${RESOURCE}tag`).sort()
  assert.deepEqual([tagsOf('one'), tagsOf('two'), tagsOf('help')],
    [[tag('c-sharp'), tag('ink'), tag('pens-and-paper')], [tag('c-plus-plus'), tag('ink'), tag('pens-and-paper')], [tag('ink')]])
  const { objects, typed, values } = graphOf(files, 'index.ttl')
  assert.deepEqual(typed(`${RESOURCE}Tag`).sort(), ['c-plus-plus', 'c-sharp', 'ink', 'pens-and-paper'].map(tag))
  const titles = (name: string) => objects(tag(name), `${RESOURCE}title`).map((term) => `${term.value}@${'language' in term && term.language}`).sort()
  assert.deepEqual([titles('ink'), titles('pens-and-paper'), titles('c-sharp')], [['Encre@fr', 'Ink@en'], ['Pens & paper@en', 'pens & paper@fr'], ['C#@en']])
  assert.deepEqual(values(tag('ink'), `${RESOURCE}identifier`), ['ink'])
  /* Each page has it in its own language, and the list of articles in that of the list */
  assert.match(files.get('two.html')!, /<a href="\/articles\?tag=ink">Encre<\/a>/)
  assert.match(files.get('articles.html')!, /data-tags="[^"]*ink[^"]*Ink/)
  assert.ok(!files.get('articles.html')!.includes('Encre'))
})

test('writes the Turtle of a page, with each value as its ontology says', async (t) => {
  const { store, objects, values, list } = graphOf(render(await siteWith(t, FILES)), 'one.ttl')
  const page = (term: string) => values(ONE, PAGE + term)
  assert.deepEqual(values(ONE, `${RDF}type`), [`${PAGE}Article`])
  assert.deepEqual(objects(ONE, `${RESOURCE}title`).map((term) => [term.value, 'language' in term && term.language]), [['"One" \\ <two>', 'en'], ['Un', 'fr']])
  assert.deepEqual(values(ONE, `${RESOURCE}tag`).sort(), ['urn:link:example:tag:ink', 'urn:link:example:tag:pen'])
  assert.deepEqual(['dateIssued', 'dateModified', 'url'].map((term) => objects(ONE, RESOURCE + term)[0]).map((term) => [term?.value, term && 'datatype' in term && term.datatype.value]),
    [['2026-01-01', `${XSD}date`], ['2026-01-02T10:00:00+01:00', `${XSD}dateTime`], ['/one', `${XSD}anyURI`]])
  assert.deepEqual([page('author'), page('status'), page('outlineMinLevel'), page('image')],
    [['urn:link:example:author:bob'], [`${PAGE}Draft`], [], ['https://example.org/img/one.jpg']])
  /* Without the page that is left out */
  assert.deepEqual(page('related').sort(), ['urn:link:example:reference:example', 'urn:link:example:reference:two'])
  assert.deepEqual(list(ONE, `${PAGE}breadcrumb`), ['urn:link:example:reference:articles', 'urn:link:example:reference:two'])
  /* Which each file says the target of */
  assert.deepEqual(values('urn:link:example:reference:two', `${RESOURCE}target`), ['https://example.org/two'])
  assert.deepEqual(values(ONE, `${RESOURCE}version`).sort(), ['https://example.com/one', 'https://example.org/two'])
  assert.deepEqual(values('https://example.com/one', `${RESOURCE}versionNumber`), ['0.9'])
  assert.deepEqual(values('https://example.com/en', `${RESOURCE}language`), ['en'])
  assert.deepEqual(page('series'), ['urn:link:example:page-series:examples'])
  const [contribution] = store.getObjects(ONE, `${PAGE}contribution`, null)
  assert.deepEqual(store.getObjects(contribution!, `${RESOURCE}description`, null).map(({ value }) => value), ['Review'])
})

test('has the versions of a page, which are versions of it, from the current one', async (t) => {
  const { list, values } = graphOf(render(await siteWith(t, {
    'site.yml': 'url: https://example.org\npageDefaults: { format: [html, ttl] }\n',
    'page/one.md': '---\ntitle: One\nversionNumber: "1.1"\npriorVersion: { versionNumber: "1.0", url: https://example.com/one }\n---\n',
  })), 'one.ttl')
  const versions = [`${ONE}/1.1`, 'https://example.com/one']
  assert.deepEqual(list(ONE, `${RESOURCE}versionHistory`), versions)
  assert.deepEqual(values(ONE, `${RESOURCE}version`).sort(), [...versions].sort())
  assert.deepEqual(versions.map((version) => ['versionNumber', 'versionOf'].map((term) => values(version, RESOURCE + term))), [[['1.1'], [ONE]], [['1.0'], [ONE]]])

  /* It is the current version that they come before, rather than the page */
  assert.deepEqual([`${ONE}/1.1`, ONE].map((version) => values(version, `${RESOURCE}priorVersion`)), [['https://example.com/one'], []])

  /* Without a number, nothing tells which is the current one */
  const without = graphOf(render(await siteWith(t, FILES)), 'one.ttl')
  assert.deepEqual([without.values(ONE, `${RESOURCE}version`).length, without.values(ONE, `${RESOURCE}versionHistory`).length], [2, 0])
})

test('has the files of a page, each with its format, and links to them', async (t) => {
  const files = render(await siteWith(t, FILES))
  const { values } = graphOf(files, 'one.ttl')
  assert.deepEqual(values(ONE, `${FILE}format`), [`${FILE}Html`, `${FILE}Turtle`])
  assert.deepEqual(values(ONE, 'http://purl.org/dc/terms/hasFormat'), [`${ONE}.html`, `${ONE}.ttl`])
  assert.deepEqual(values(`${ONE}.ttl`, `${FILE}format`), [`${FILE}Turtle`])
  assert.match(files.get('one.html')!, /<link type="text\/turtle" rel="alternate" href="https:\/\/example\.org\/one\.ttl" \/>/)
  for (const name of ['404', 'bookmarks']) assert.ok(!files.has(`${name}.ttl`) && !files.get(`${name}.html`)!.includes('text/turtle'), name)

  const byDefault = render(await siteWith(t))
  assert.deepEqual([...byDefault.keys()].filter((name) => name.endsWith('.ttl')), ['shapes.ttl'])
  assert.ok(!byDefault.get('one.html')!.includes('text/turtle'))
})

test('has authors, series, collections and their entries with the page they are on', async (t) => {
  const files = render(await siteWith(t, FILES))
  const authors = graphOf(files, 'authors.ttl')
  assert.deepEqual(authors.typed(`${PAGE}Author`), ['urn:link:example:author:ada', 'urn:link:example:author:bob'])
  assert.deepEqual(authors.values('urn:link:example:author:ada', `${PAGE}authorBio`), ['Wrote *programs*.'])
  assert.deepEqual(authors.values('urn:link:example:collection:author', `${PAGE}memberType`), [`${PAGE}Author`])
  assert.deepEqual(authors.values('urn:link:example:collection:author', `${PAGE}member`), ['urn:link:example:author:ada', 'urn:link:example:author:bob'])
  /* Without the page that is left out, and that which is an earlier version of another */
  assert.deepEqual(graphOf(files, 'articles.ttl').values('urn:link:example:collection:article', `${PAGE}member`), [ONE])
  /* A URN leads nowhere, so a page describes the authors that it names too */
  assert.deepEqual(graphOf(files, 'one.ttl').typed(`${PAGE}Author`).sort(), ['urn:link:example:author:ada', 'urn:link:example:author:bob'])

  assert.deepEqual(graphOf(files, 'series.ttl').list('urn:link:example:page-series:examples', `${PAGE}page`), ['https://example.org/two', ONE])

  const gigs = graphOf(files, 'gigs.ttl')
  assert.deepEqual(gigs.values('https://example.org/gigs', `${PAGE}collection`), ['urn:link:example:collection:gig'])
  assert.deepEqual(gigs.objects('https://example.org/gigs', `${PAGE}pageSize`).map((term) => 'datatype' in term && term.datatype.value), [`${XSD}positiveInteger`])
  const [launch] = gigs.store.getSubjects(`${RDF}type`, 'https://schema.org/Event', null)
  assert.deepEqual(gigs.objects('urn:link:example:collection:gig', `${PAGE}member`).map(({ value }) => value), [launch!.value])
  const property = (path: string) => gigs.store.getObjects(launch!, path, null).map(({ value }) => value)
  assert.deepEqual([property(`${RESOURCE}title`), property('https://schema.org/startDate'), property('https://example.com/seats'), property('https://example.com/page')],
    [['Launch'], ['2027-03-04T18:00:00Z'], ['20'], ['https://example.org/two']])

  assert.deepEqual(graphOf(files, 'cake.ttl').values('https://example.org/cake', `${RDF}type`), ['https://schema.org/Recipe', `${PAGE}Page`])
})

test('has the site on the homepage, with its files, links and feed', async (t) => {
  const { store, objects, values, list, typed } = graphOf(render(await siteWith(t, FILES)), 'index.ttl')
  const website = 'https://example.org/#website'
  assert.deepEqual(typed(`${SITE}Site`), [website])
  assert.deepEqual(objects(website, `${RESOURCE}title`).map(({ value }) => value), ['Test', 'Essai'])
  assert.deepEqual(values(website, `${SITE}logo`), ['https://example.org/a.svg'])
  assert.deepEqual(values('https://example.org/a.svg', `${FILE}format`), [`${FILE}Svg`])
  assert.deepEqual(list(website, `${SITE}headerNavigation`), ['urn:link:example:reference:two', 'urn:link:example:reference:articles'])
  assert.deepEqual(list(website, `${SITE}searchFilter`), [`${RDF}type`, `${RESOURCE}tag`])
  assert.ok(values(website, `${SITE}asset`).includes('https://example.org/img/one.jpg'))
  assert.ok(!values(website, `${SITE}page`).includes('https://example.org/later'))
  assert.deepEqual(['namespacePrefix', 'namespaceUri'].map((term) => values(website, SITE + term)), [['example'], ['https://example.org/']])
  /* With those that it uses */
  for (const name of ['articles', 'example', 'two']) assert.ok(values(website, `${SITE}reference`).includes(`urn:link:example:reference:${name}`), name)
  assert.deepEqual(['icon', 'identifier', 'title', 'target'].map((term) => values('urn:link:example:reference:two', RESOURCE + term)), [['https://example.org/one.svg'], ['two'], ['Two'], ['https://example.org/two']])
  assert.deepEqual(values('https://example.org/feed.xml', `${FILE}format`), [`${FILE}Xml`])
  /* The defaults of pages are not RDF, as each page has them */
  assert.ok(!store.getPredicates(website, null, null).some(({ value }) => value.includes('efault')))
})

test('keeps a link apart from the page that it is to, which has a title of its own', async (t) => {
  const { values } = graphOf(render(await siteWith(t, { ...FILES, 'data/reference.yml': `${FILES['data/reference.yml']}news: { title: News, target: /feed.xml, tag: Pen }\n` })), 'index.ttl')
  const [feed, link] = ['https://example.org/feed.xml', 'urn:link:example:reference:news'].map((address) => ['title', 'tag'].map((term) => values(address, RESOURCE + term)))
  assert.deepEqual([feed, link], [[['Feed'], []], [['News'], ['urn:link:example:tag:pen']]])
})

test('describes the pages without Turtle with the homepage', async (t) => {
  const { values } = graphOf(render(await siteWith(t, { ...FILES, 'page/plain.md': '---\ntitle: Plain\nformat: html\n---\n' })), 'index.ttl')
  assert.deepEqual(['404', 'bookmarks', 'feed.xml', 'plain', 'one'].map((name) => ['title', 'url'].map((term) => values(`https://example.org/${name}`, RESOURCE + term).length)),
    [[1, 1], [1, 1], [1, 1], [1, 1], [0, 0]])
})

test('writes lists as lists, and what has no address in its place', async (t) => {
  const files = render(await siteWith(t, FILES))
  assert.match(files.get('one.ttl')!, /page:breadcrumb \(<urn:link:example:reference:articles> <urn:link:example:reference:two>\)/)
  assert.match(files.get('one.ttl')!, /page:contribution \[\s+a page:PageContribution;/)
  for (const [name, text] of files) if (name.endsWith('.ttl') && name !== 'shapes.ttl') assert.ok(!text.includes('_:'), name)
})

test('chooses the format that a request prefers', () => {
  const types = ['text/html', 'text/turtle']
  const cases: [string | undefined, string][] = [
    [undefined, 'text/html'],
    ['*/*', 'text/html'],
    ['text/turtle', 'text/turtle'],
    ['text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'text/html'],
    ['text/turtle;q=0.5, text/html;q=0.4', 'text/turtle'],
    ['text/*;q=0.5, text/turtle', 'text/turtle'],
    ['text/html;q=0, */*', 'text/turtle'],
    ['image/png', 'text/html'],
  ]
  for (const [accept, expected] of cases) assert.equal(preferredType(accept, types), expected, accept)
  assert.equal(preferredType('text/html', []), undefined)
})

test('gives the Markdown of a page the properties it has from elsewhere', async (t) => {
  const files = render(await siteWith(t, {
    'site.yml': 'url: https://example.org\npageDefaults: { format: [html, md], language: en, status: Draft, imageDescription: { en: A, fr: B }, override: { targetClass: Article, outlineMinLevel: 2, inFeed: true } }\n',
    'data/page-series.yml': 'examples: { title: Examples, page: [/two, /one] }\n',
    'page/one.md': '---\n# A comment\ntitle: One\nversionNumber: "1.0" # Quoted\nstatus: Stable\noutlineMinLevel:\n---\n\n---\n\nSome *text*.\n',
  }))
  assert.equal(files.get('one.md'), `---
# A comment
title: One
versionNumber: "1.0" # Quoted
status: Stable
outlineMinLevel:
type: Article
url: /one
template: article
format:
  - html
  - md
language: en
imageDescription:
  en: A
  fr: B
inFeed: true
series:
  - examples
---

---

Some *text*.
`)
})

test('has every property of a page in its Markdown as it is written in YAML', async (t) => {
  const inherited = {
    description: { en: 'A page', fr: 'Une page' },
    author: ['ada', 'bob'],
    contribution: { author: 'bob', description: 'Review' },
    about: 'https://www.wikidata.org/entity/Q54837',
    tag: ['Ink', 'Pen'],
    language: 'en',
    image: '/img/one.jpg',
    imageDescription: 'A photo',
    dateCreated: '2026-01-01',
    dateIssued: '2026-01-02T10:30:00Z',
    dateModified: '2026-01-03',
    versionNumber: '1.0',
    status: 'Stable',
    breadcrumb: ['/help', '/two'],
    related: ['link:example', '/two'],
    citation: 'link:example',
    gitSourceControlUri: 'https://github.com/example/one',
    isReplacedBy: '/two',
    translation: { language: 'fr', url: 'https://fr.example/one' },
    headingStyle: 'Numbered',
    outlineMinLevel: 2,
    outlineMaxLevel: 3,
    script: '/js/a.js',
    inFeed: true,
    inSearch: false,
    inSitemap: true,
  }
  const files = render(await siteWith(t, {
    'site.yml': stringify({ url: 'https://example.org', pageDefaults: { override: { targetNode: '/one', format: ['html', 'md'], ...inherited } } }),
    'data/author.yml': 'ada: { authorName: Ada }\nbob: { authorName: Bob }\n',
    'page/one.md': '---\ntitle: One\n---\n',
  }))
  const { title, type, url, format, template, ...read } = parse(files.get('one.md')!.split('---')[1]!)
  assert.deepEqual({ title, type, url, format }, { title: 'One', type: 'Article', url: '/one', format: ['html', 'md'] })
  assert.deepEqual(read, inherited)
})

test('publishes the Markdown of a page, as its content', async (t) => {
  const written = '---\n# A comment\ntitle: One\nformat: [ html, md, ttl ]\n---\n\nSome *text*.\n'
  const files = render(await siteWith(t, { 'site.yml': 'url: https://example.org\npageDefaults: { format: [html, md] }\n', 'page/one.md': written }))
  assert.equal(files.get('one.md'), written.replace(' ]\n', ' ]\ntype: Article\nurl: /one\ntemplate: article\n'))
  const { values } = graphOf(files, 'one.ttl')
  assert.deepEqual(values(ONE, `${PAGE}content`), [`${ONE}.md`])
  assert.deepEqual(values(`${ONE}.md`, `${FILE}format`), [`${FILE}Markdown`])

  const page = files.get('one.html')!
  assert.match(page, /<link type="text\/markdown" rel="alternate" href="https:\/\/example\.org\/one\.md" \/>/)
  assert.ok(page.includes('<dt>Formats</dt><dd><span aria-current="page">HTML</span>, <a href="/one.md">Markdown</a>, <a href="/one.ttl">Turtle</a></dd>'))

  /* So do the default pages, which are Markdown too */
  assert.ok(files.has('articles.md'))
  assert.ok(!render(await siteWith(t)).get('one.html')!.includes('<dt>Formats</dt>'))
})

test('makes the URN of what has no address from that of the site, and its name', async (t) => {
  const files = render(await siteWith(t, {
    'site.yml': 'title: Test\nurl: https://example.org\nurn: urn:example:test\nauthor: [ada, bob, eve]\npageDefaults: { format: [html, ttl], language: en }\n',
    'data/author.yml': 'ada: { authorName: Ada }\nbob: { authorName: Bob, urn: "urn:uuid:6f1f3b0e-8f2f-4d3e-9b1a-2f6d5c4b3a21" }\neve: { authorName: Eve, id: https://example.com/eve, urn: "urn:example:eve" }\n',
    'data/reference.yml': 'example: { title: Example, target: https://example.com/ }\n',
    'page/one.md': '---\ntitle: One\nurn: urn:example:one\nrelated: link:example\n---\n',
  }))
  const { typed, values } = graphOf(files, 'index.ttl')
  assert.deepEqual(typed(`${PAGE}Author`).sort(), ['https://example.com/eve', 'urn:example:test:author:ada', 'urn:uuid:6f1f3b0e-8f2f-4d3e-9b1a-2f6d5c4b3a21'])
  assert.deepEqual(['https://example.org/#website', 'https://example.com/eve'].map((address) => values(address, `${RESOURCE}urn`)), [['urn:example:test'], ['urn:example:eve']])
  const one = graphOf(files, 'one.ttl')
  /* A page is still at its address */
  assert.deepEqual([one.values(ONE, `${RESOURCE}urn`), one.values(ONE, `${PAGE}related`)], [['urn:example:one'], ['urn:example:test:reference:example']])
})

test('describes what a page names, but for its lists', async (t) => {
  const one = graphOf(render(await siteWith(t, FILES)), 'one.ttl')
  /* Its pages are a list, which is only with the page that shows it */
  assert.deepEqual([`${RESOURCE}title`, `${PAGE}page`].map((term) => one.values('urn:link:example:page-series:examples', term)), [['Examples'], []])
  assert.deepEqual(one.values('urn:link:example:author:bob', `${RESOURCE}identifier`), ['bob'])
  const articles = render(await siteWith(t, FILES)).get('articles.ttl')!
  assert.match(articles, /resource:orderBy \(\[\s+a resource:Ordering;\s+resource:orderDirection resource:Descending;\s+resource:orderProperty resource:dateIssued\s+\]\)/)
})
