import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Parser, Store } from 'n3'
import { render } from '../src/mod.ts'
import { preferredType } from '../src/utils/negotiation.ts'
import { siteWith } from './fixture.ts'

const FILE = 'https://ns.rdf.link/file/'
const PAGE = 'https://ns.rdf.link/page/'
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const SITE = 'https://ns.rdf.link/site/'
const XSD = 'http://www.w3.org/2001/XMLSchema#'
const ONE = 'https://example.org/one'

const FILES = {
  'config.yml': 'title: { en: Test, fr: Essai }\nurl: https://example.org\nauthor: ada\nlogo: "/a.svg#root"\nheaderNavigation: [/two, /articles]\nsearchFilter: { type: Kind, tag: }\npageDefaults: { language: en, status: Draft, format: [html, ttl], override: { targetClass: Article, outlineMinLevel: 2 } }\n',
  'data/author.yml': 'ada:\n  authorName: Ada\n  authorBio: Wrote *programs*.\nbob:\n  authorName: Bob\n',
  'data/collection.yml': 'gig: { title: Gigs, memberType: Gig }\n',
  'data/gig.yml': 'launch: { title: Launch, startDate: 2027-03-04T18:00Z, seats: 20, page: [/two, /later] }\n',
  'data/link.yml': 'example: { title: Example, url: https://example.com/, tag: Pen }\ntwo: { url: /two, icon: "/one.svg#root" }\n',
  'data/page-series.yml': 'examples: { title: Examples, page: [/two, /one] }\n',
  'type/gig.yml': 'class: https://schema.org/Event\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date }\n  seats: { path: https://example.com/seats, datatype: Integer }\n  page: { path: https://example.com/page, class: Page }\n',
  'type/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  recipeYield: { path: https://schema.org/recipeYield, datatype: Text }\n',
  'page/cake.md': '---\ntype: Recipe\ntitle: Cake\nrecipeYield: For 8\n---\n',
  'page/gigs.md': '---\ntype: CollectionPage\ntitle: Gigs\ncollection: gig\npageSize: 5\n---\n',
  'page/later.md': '---\ntitle: Later\npublished: false\n---\n',
  'page/one.md': `---
title: { en: '"One" \\ <two>', fr: Un }
author: bob
contribution: { author: ada, description: Review }
dateIssued: 2026-01-01
dateModified: 2026-01-02T10:00+01:00
language: fr
outlineMinLevel:
parent: [/articles, /two]
image: /img/one.jpg
priorVersion: [{ version: "0.9", url: https://example.com/one }, /two]
related: [example, /two, /later]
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

test('writes the Turtle of a page, with each value as its ontology says', async (t) => {
  const { store, objects, values, list } = graphOf(render(await siteWith(t, FILES)), 'one.ttl')
  const page = (term: string) => values(ONE, PAGE + term)
  assert.deepEqual(values(ONE, `${RDF}type`), [`${PAGE}Article`])
  assert.deepEqual(objects(ONE, `${PAGE}title`).map((term) => [term.value, 'language' in term && term.language]), [['"One" \\ <two>', 'en'], ['Un', 'fr']])
  assert.deepEqual(objects(ONE, `${PAGE}tag`).map((term) => [term.value, 'language' in term && term.language]), [['Pen', 'fr'], ['Ink', 'fr']])
  assert.deepEqual(['dateIssued', 'dateModified', 'url'].map((term) => objects(ONE, PAGE + term)[0]).map((term) => [term?.value, term && 'datatype' in term && term.datatype.value]),
    [['2026-01-01', `${XSD}date`], ['2026-01-02T10:00:00+01:00', `${XSD}dateTime`], ['/one', `${XSD}anyURI`]])
  assert.deepEqual([page('author'), page('status'), page('outlineMinLevel'), page('image')],
    [['https://example.org/authors#bob'], [`${PAGE}Draft`], [], ['https://example.org/img/one.jpg']])
  /* Without the page that is left out */
  assert.deepEqual(page('related').sort(), ['https://example.com/', 'https://example.org/two'])
  assert.deepEqual(list(ONE, `${PAGE}parent`), ['https://example.org/articles', 'https://example.org/two'])
  assert.deepEqual(page('priorVersion').sort(), ['https://example.com/one', 'https://example.org/two'])
  assert.deepEqual(values('https://example.com/one', `${PAGE}version`), ['0.9'])
  assert.deepEqual(values('https://example.com/en', `${PAGE}language`), ['en'])
  assert.deepEqual(page('series'), ['https://example.org/series#examples'])
  const [contribution] = store.getObjects(ONE, `${PAGE}contribution`, null)
  assert.deepEqual(store.getObjects(contribution!, `${PAGE}description`, null).map(({ value }) => value), ['Review'])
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
  assert.ok(![...byDefault.keys()].some((name) => name.endsWith('.ttl')))
  assert.ok(!byDefault.get('one.html')!.includes('text/turtle'))
})

test('has authors, series, collections and their entries with the page they are on', async (t) => {
  const files = render(await siteWith(t, FILES))
  const authors = graphOf(files, 'authors.ttl')
  assert.deepEqual(authors.typed(`${PAGE}Author`), ['https://example.org/authors#ada', 'https://example.org/authors#bob'])
  assert.deepEqual(authors.values('https://example.org/authors#ada', `${PAGE}authorBio`), ['Wrote programs.'])
  assert.deepEqual(authors.values('https://example.org/authors#collection-author', `${PAGE}memberType`), [`${PAGE}Author`])
  assert.deepEqual(authors.values('https://example.org/authors#collection-author', `${PAGE}member`), ['https://example.org/authors#ada', 'https://example.org/authors#bob'])
  /* Without the page that is left out */
  assert.deepEqual(graphOf(files, 'articles.ttl').values('https://example.org/articles#collection-article', `${PAGE}member`).sort(), [ONE, 'https://example.org/two'])
  assert.deepEqual(graphOf(files, 'one.ttl').typed(`${PAGE}Author`), [])

  assert.deepEqual(graphOf(files, 'series.ttl').list('https://example.org/series#examples', `${PAGE}page`), ['https://example.org/two', ONE])

  const gigs = graphOf(files, 'gigs.ttl')
  assert.deepEqual(gigs.values('https://example.org/gigs', `${PAGE}collection`), ['https://example.org/gigs#collection-gig'])
  assert.deepEqual(gigs.objects('https://example.org/gigs', `${PAGE}pageSize`).map((term) => 'datatype' in term && term.datatype.value), [`${XSD}positiveInteger`])
  const [launch] = gigs.store.getSubjects(`${RDF}type`, 'https://schema.org/Event', null)
  assert.deepEqual(gigs.objects('https://example.org/gigs#collection-gig', `${PAGE}member`).map(({ value }) => value), [launch!.value])
  const property = (path: string) => gigs.store.getObjects(launch!, path, null).map(({ value }) => value)
  assert.deepEqual([property(`${PAGE}title`), property('https://schema.org/startDate'), property('https://example.com/seats'), property('https://example.com/page')],
    [['Launch'], ['2027-03-04T18:00:00Z'], ['20'], ['https://example.org/two']])

  assert.deepEqual(graphOf(files, 'cake.ttl').values('https://example.org/cake', `${RDF}type`), ['https://schema.org/Recipe', `${PAGE}Page`])
})

test('has the site on the homepage, with its files, links and feed', async (t) => {
  const { store, objects, values, list, typed } = graphOf(render(await siteWith(t, FILES)), 'index.ttl')
  const website = 'https://example.org/#website'
  assert.deepEqual(typed(`${SITE}Site`), [website])
  assert.deepEqual(objects(website, `${SITE}title`).map(({ value }) => value), ['Test', 'Essai'])
  assert.deepEqual(values(website, `${SITE}logo`), ['https://example.org/a.svg'])
  assert.deepEqual(values('https://example.org/a.svg', `${FILE}format`), [`${FILE}Svg`])
  assert.deepEqual(list(website, `${SITE}headerNavigation`), ['https://example.org/#link-two', 'https://example.org/#link-articles'])
  assert.deepEqual(list(website, `${SITE}searchFilter`), [`${RDF}type`, `${PAGE}tag`])
  assert.ok(values(website, `${SITE}asset`).includes('https://example.org/img/one.jpg'))
  assert.ok(!values(website, `${SITE}page`).includes('https://example.org/later'))
  assert.deepEqual(values(website, `${SITE}link`).sort(), ['https://example.com/', 'https://example.org/#link-two'])
  assert.deepEqual(['icon', 'title', 'url'].map((term) => values('https://example.org/#link-two', PAGE + term)), [['https://example.org/one.svg'], ['Two'], ['/two']])
  assert.deepEqual(values('https://example.org/feed.xml', `${FILE}format`), [`${FILE}Xml`])
  const [defaults] = store.getObjects(website, `${SITE}pageDefaults`, null)
  const [override] = store.getObjects(defaults!, `${SITE}override`, null)
  assert.deepEqual(store.getObjects(override!, 'http://www.w3.org/ns/shacl#targetClass', null).map(({ value }) => value), ['https://ns.rdf.link/page/Article'])
})

test('keeps a link apart from the page that it is to, which has a title of its own', async (t) => {
  const { values } = graphOf(render(await siteWith(t, { ...FILES, 'data/link.yml': `${FILES['data/link.yml']}news: { title: News, url: /feed.xml, tag: Pen }\n` })), 'index.ttl')
  const [feed, link] = ['feed.xml', '#link-news'].map((name) => ['title', 'tag'].map((term) => values(`https://example.org/${name}`, PAGE + term)))
  assert.deepEqual([feed, link], [[['Feed'], []], [['News'], ['Pen']]])
})

test('writes lists as lists, and what has no address in its place', async (t) => {
  const files = render(await siteWith(t, FILES))
  assert.match(files.get('one.ttl')!, /page:parent \(<https:\/\/example\.org\/articles> <https:\/\/example\.org\/two>\)/)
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
    'config.yml': 'url: https://example.org\npageDefaults: { format: [html, md], language: en, status: Draft, imageDescription: { en: A, fr: B }, override: { targetClass: Article, outlineMinLevel: 2, inFeed: true } }\n',
    'data/page-series.yml': 'examples: { title: Examples, page: [/two, /one] }\n',
    'page/one.md': '---\n# A comment\ntitle: One\nversion: "1.0" # Quoted\nstatus: Stable\noutlineMinLevel:\n---\n\n---\n\nSome *text*.\n',
  }))
  assert.equal(files.get('one.md'), `---
# A comment
title: One
version: "1.0" # Quoted
status: Stable
outlineMinLevel:
format:
  - html
  - md
language: en
imageDescription:
  en: A
  fr: B
inFeed: true
type: Article
url: /one
series:
  - examples
---

---

Some *text*.
`)
})

test('publishes the Markdown of a page, as its content', async (t) => {
  const written = '---\n# A comment\ntitle: One\nformat: [ html, md, ttl ]\n---\n\nSome *text*.\n'
  const files = render(await siteWith(t, { 'config.yml': 'url: https://example.org\npageDefaults: { format: [html, md] }\n', 'page/one.md': written }))
  assert.equal(files.get('one.md'), written.replace(' ]\n', ' ]\ntype: Article\nurl: /one\n'))
  const { values } = graphOf(files, 'one.ttl')
  assert.deepEqual(values(ONE, `${PAGE}content`), [`${ONE}.md`])
  assert.deepEqual(values(`${ONE}.md`, `${FILE}format`), [`${FILE}Markdown`])

  const page = files.get('one.html')!
  assert.match(page, /<link type="text\/markdown" rel="alternate" href="https:\/\/example\.org\/one\.md" \/>/)
  assert.ok(page.includes('<dt>Formats</dt><dd><span aria-current="page">HTML</span>, <a href="/one.md">Markdown</a>, <a href="/one.ttl">Turtle</a></dd>'))

  /* The default page of a collection has no file */
  assert.ok(files.has('articles.html') && !files.has('articles.md') && !files.get('articles.html')!.includes('text/markdown'))
  assert.ok(!render(await siteWith(t)).get('one.html')!.includes('<dt>Formats</dt>'))
})
