import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test, type TestContext } from 'node:test'
import { COLLECTION, PAGE, SITE } from '../src/content/check.ts'
import { DEFAULT_TYPES, SiteError } from '../src/mod.ts'
import { siteWith } from './fixture.ts'

/* The problems found with an article that has the front matter given */
async function problems(t: TestContext, frontMatter: string, files: Record<string, string> = {}): Promise<string[]> {
  try {
    await siteWith(t, { 'page/one.md': `---\ntype: Article\ntitle: One\n${frontMatter}\n---\n`, ...files })
    return []
  } catch (error) {
    assert.ok(error instanceof SiteError, String(error))
    return error.message.split('\n').slice(1).map((line) => line.replace(/^- (page\/one\.md: )?/, ''))
  }
}

test('has a check for every term of the ontologies, and no other', async () => {
  const terms = async (name: string) =>
    [...(await readFile(new URL(`../ontology/${name}.ttl`, import.meta.url), 'utf8')).matchAll(/^:([a-z]\w*)$/gm)].map((match) => match[1])
  /* type is RDF's own, a page's series is where data/page-series.yml lists it,
     whether it is bookmarked is known to its reader's browser, and a site's pages and links are in files rather than config.md */
  assert.deepEqual([...new Set([...Object.keys({ ...PAGE, ...COLLECTION }), ...Object.values(DEFAULT_TYPES).flatMap(({ property }) => Object.keys(property ?? {}))]), 'bookmarked', 'series'].filter((key) => key !== 'type').sort(), (await terms('page')).sort())
  assert.deepEqual([...Object.keys(SITE), 'link', 'page', 'pageType'].sort(), (await terms('site')).sort())
})

test('declares the types that every site has as a site declares its own, with the terms and labels of the ontology', async (t) => {
  const ontology = await readFile(new URL('../ontology/page.ttl', import.meta.url), 'utf8')
  const labelOf = (term: string) => new RegExp(`^:${term}$[^]*?rdfs:label "([^"]*)"@en`, 'm').exec(ontology)?.[1]
  assert.equal(DEFAULT_TYPES.Author?.property?.authorName?.label, 'author name')
  assert.deepEqual(Object.keys(DEFAULT_TYPES), ['Author', 'Documentation', 'Link', 'PageSeries'])
  for (const [name, type] of Object.entries(DEFAULT_TYPES)) {
    assert.equal(type.class, `https://ns.rdf.link/page/${name}`)
    for (const [key, { path, label }] of Object.entries(type.property ?? {})) {
      assert.equal(path, `https://ns.rdf.link/page/${key}`)
      assert.equal(label, labelOf(key))
    }
    /* A site's own have a title, description and url already */
    const property = Object.fromEntries(Object.entries(type.property ?? {}).filter(([key]) => !['title', 'description', 'url'].includes(key)))
    assert.deepEqual(await problems(t, '', { 'type/own.yml': JSON.stringify({ ...type, property }) }), [])
  }
})

test('takes every property written as it should be', async (t) => {
  assert.deepEqual(await problems(t, `
about: https://www.wikidata.org/entity/Q54837
author: ada
citation: [example, /two]
contribution: { author: ada, description: Review }
dateIssued: 2026-12-21T10:00:00+01:00
dateModified: 2026-12-21
headingStyle: Numbered
language: pt-BR
outlineMaxLevel:
parent: [/articles]
priorVersion: [/two, { version: "1.0", url: /two }]
related: /two
status: Stable
tag: Ink
translation: { language: fr, url: https://example.com/fr }
version: "1.1"`), [])
})

test('names misspelled properties, and what they may be', async (t) => {
  assert.deepEqual(await problems(t, 'titel: One\ndateissued: 2026-01-01\ncolour: red'), [
    'titel is not a property it can have. Did you mean title?',
    'dateissued is not a property it can have. Did you mean dateIssued?',
    'colour is not a property it can have',
  ])
})

test('finds values of the wrong kind', async (t) => {
  assert.deepEqual(await problems(t, 'version: 1.0\ninFeed: "no"\nstatus: draft\noutlineMinLevel: 7\nparent: /two\ntag: [Ink, 2026]\ncontribution: { author: ada }'), [
    'version must be text, in quotes, not 1',
    'inFeed must be true or false, not "no"',
    'status must be one of Draft, Stable, Archived, not "draft"',
    'outlineMinLevel must be a heading level, from 1 to 6, not 7',
    'parent must be a list, not "/two"',
    'tag must be text, in quotes, not 2026',
    'contribution: description is missing',
  ])
})

test('finds images without an address', async (t) => {
  for (const image of ['/img/one.jpg', 'https://example.com/one.jpg']) assert.deepEqual(await problems(t, `image: ${image}`), [])
  for (const image of ['img/one.jpg', '//example.com/one.jpg']) {
    const [problem] = await problems(t, `image: ${image}`)
    assert.match(problem ?? '', /^image must be an address on this site/, image)
  }
})

test('finds dates that are not, and in the wrong order', async (t) => {
  for (const date of ['yesterday', '2026-02-30', '2026-13-01', '2026-1-1', '2026-01-01T10:00', '2026-01-01T25:00:00Z']) {
    const [problem] = await problems(t, `dateIssued: ${date}`)
    assert.match(problem ?? '', /^dateIssued must be a date/, date)
  }
  assert.deepEqual(await problems(t, 'dateIssued: 2026-01-02\ndateModified: 2026-01-01T23:00:00Z'),
    ['dateModified, 2026-01-01T23:00:00Z, is before dateIssued, 2026-01-02'])
})

test('finds authors and pages that are not there', async (t) => {
  assert.deepEqual(await problems(t, 'author: bob\nparent: [/missing]\nrelated: [/two, nowhere, "#body", /feed.xml, /404]'), [
    'author names bob, which is not an author in data/author.yml',
    'parent names /missing, which is not a page on this site',
    'related names nowhere, which is not the address of a page on this site, or a link in data/link.yml',
  ])
})

test('checks the other files, and lists the problems of all', async (t) => {
  assert.deepEqual(await problems(t, 'titel: One', {
    'config.md': '---\ntitle: Test site\nurl: https://example.org/\nauthor: bob\ndisalowedUserAgent: GPTBot\ndefaults: [{ pageType: Artcle }]\nnotFoundPage: { url: /lost }\nfeed: { url: /feed, collection: author }\nrobots: { url: /crawlers.txt }\n---\n',
    'data/author.yml': 'ada:\n  authorBio: A name is needed.\n',
    'data/collection.yml': 'article:\n  title: Articles\n  url: articles\n  memberType: Articles\n',
    'data/link.yml': 'feed:\n  url: feed.xml\nmap:\n  url: /sitemap.xml\nother:\n  title: Other\nnone:\ntop:\nseries:\n  icn: /series.svg\n',
    'data/page-series.yml': 'My series:\n',
  }), [
    'config.md: url must be a full address without a / at its end, such as https://example.org, not "https://example.org/"',
    'config.md: author names bob, which is not an author in data/author.yml',
    'config.md: disalowedUserAgent is not a property it can have. Did you mean disallowedUserAgent?',
    'config.md: defaults: pageType must be one of Article, CollectionPage, Documentation, Page, not "Artcle"',
    'config.md: notFoundPage: url must be /404, not "/lost"',
    'config.md: feed: url must be the address of a file on this site, such as /feed.xml, not "/feed"',
    'config.md: feed: collection names author, which is not a collection of pages, or a series, of this site',
    'config.md: robots: url must be /robots.txt, not "/crawlers.txt"',
    'data/author.yml: ada: authorName is missing',
    'data/collection.yml: article: memberType must be one of Article, Author, CollectionPage, Documentation, Link, Page, PageSeries, or the full address of a class, such as https://schema.org/Event, not "Articles"',
    'data/collection.yml: article: url is not a property it can have',
    'data/link.yml: feed: url must be an address on this site, such as /feed.xml, a place in the page, such as #body, or a full address, such as https://example.org/, not "feed.xml"',
    'data/link.yml: feed: title is missing',
    'data/link.yml: map: title is missing',
    'data/link.yml: other: url is missing',
    'data/link.yml: none: must have properties, not be null',
    'data/link.yml: series: icn is not a property it can have. Did you mean icon?',
    'data/page-series.yml: My series must be a name of lowercase letters, digits and hyphens',
    'data/page-series.yml: My series: must have properties, not be null',
    'titel is not a property it can have. Did you mean title?',
  ])
})

test("finds mistakes in collections, and in the site's own data", async (t) => {
  assert.deepEqual(await problems(t, '', {
    'data/collection.yml': 'article: { memberType: Page }\nevent: { title: Events, memberType: https://schema.org/Event }\nguides: { memberType: Documentation }\nnone:\nplace: { title: Places, memberType: https://schema.org/Place }\n',
    'data/event.yml': 'launch: { titel: Launch }\n',
    'data/person.yml': 'ada: { title: Ada }\n',
    'data/page-series.yml': 'event: { title: Events, page: /two }\n',
  }), [
    'data/collection.yml: article: memberType must be Article, not "Page"',
    'data/collection.yml: guides: title is missing',
    'data/collection.yml: none: must have properties, not be null',
    'data/collection.yml: place: its members are missing, in data/place.yml',
    'data/page-series.yml: event is already the name of a collection',
    'data/event.yml: launch: title is missing',
    'data/event.yml: launch: titel is not a property it can have. Did you mean title?',
    'data/person.yml: data/collection.yml has no collection person with a type of the site\'s own, or the address of a class, as its memberType',
  ])
})

test("finds mistakes in the site's own types, their entries and templates", async (t) => {
  const collection = { 'data/collection.yml': 'event: { title: Events, memberType: Event }\n' }
  assert.deepEqual(await problems(t, '', {
    ...collection,
    'type/article.yml': 'class: https://schema.org/Article\n',
    'type/event.yml': 'class: Event\nproperty:\n  title: { path: https://schema.org/name, datatype: Text }\n  start-date: { path: https://schema.org/startDate, datatype: Date }\n  seats: { datatype: Integer }\n  venue: { path: https://example.com/venue }\n  talk: { path: https://example.com/talk, datatype: Text, class: Page }\n',
    'type/my_place.yml': 'class: https://schema.org/Place\n',
    'data/event.yml': 'launch: { title: Launch, seats: 3 }\n',
    'template/party.js': 'export const party = 1\n',
  }), [
    'type/article.yml: Article is already the name of a type that every site has',
    'type/event.yml: class must be a full address, such as https://example.org/, not "Event"',
    'type/event.yml: property: title is a property that every type has already',
    'type/event.yml: property: start-date must be a name of letters and digits, starting with a lowercase letter',
    'type/event.yml: property: seats: path is missing',
    'type/event.yml: property: seats: datatype must be one of Boolean, Date, File, Markdown, Number, Text, Url, not "Integer"',
    'type/event.yml: property: venue: datatype is missing, or class',
    'type/event.yml: property: talk: has both a datatype and a class, and can only have one',
    'type/my_place.yml: its name must have only lowercase letters, digits and hyphens, such as music-event.yml',
    'template/party.js: its type is missing, in type/party.yml',
    'template/party.js: must export a function by default',
  ])
  assert.deepEqual(await problems(t, '', {
    ...collection,
    'type/event.yml': 'class: https://schema.org/Event\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date, required: true }\n  page: { path: https://example.com/page, class: Page, multiple: true }\n  seats: { path: https://example.com/seats, datatype: Number }\n',
    'data/event.yml': 'launch: { title: Launch, seats: many }\nparty: { title: Party, startDate: March, place: London, page: [/one, /none], seats: [1] }\n',
  }), [
    'data/event.yml: launch: startDate is missing',
    'data/event.yml: launch: seats must be a number, not "many"',
    'data/event.yml: party: startDate must be a date, such as 2026-12-21 or 2026-12-21T16:30:00Z, not "March"',
    'data/event.yml: party: place is not a property it can have. Did you mean page?',
    'data/event.yml: party: page names /none, which is not a page on this site',
    'data/event.yml: party: seats must be a number, not [1]',
  ])
})

test("finds mistakes in pages of the site's own types, and in their types", async (t) => {
  assert.deepEqual(await problems(t, 'servings: 2', {
    'type/documentation.yml': 'class: https://example.com/Documentation\nsubClassOf: Page\n',
    'type/event.yml': 'class: https://schema.org/Event\nsubClassOf: Article\n',
    'type/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  servings: { path: https://example.com/servings, datatype: Number, required: true }\n  tag: { path: https://example.com/tag, datatype: Text }\n  content: { path: https://example.com/content, datatype: Text }\n  time: { path: https://example.com/time, title: Time, datatype: Text }\n',
    'page/cake.md': '---\ntype: Recipe\ntitle: Cake\n---\n',
    'page/party.md': '---\ntype: Event\ntitle: Party\n---\n',
    'page/tart.md': '---\ntype: Recipe\ntitle: Tart\nservings: many\nauthor: ada\n---\n',
  }), [
    'type/documentation.yml: Documentation is already the name of a type that every site has',
    'type/event.yml: subClassOf must be Page, not "Article"',
    'type/recipe.yml: property: tag is a property that every page has already',
    'type/recipe.yml: property: content is a property that every page has already',
    'type/recipe.yml: property: time: title is not a property it can have',
    'page/cake.md: servings is missing',
    'servings is not a property it can have',
    'page/party.md: type must be one of Article, CollectionPage, Documentation, Page, Recipe, not "Event"',
    'page/tart.md: servings must be a number, not "many"',
  ])
})

test('finds pages and lists of collections that are not there', async (t) => {
  assert.deepEqual(await problems(t, '', {
    'data/collection.yml': 'author:\n',
    'page/a.md': '---\ntype: CollectionPage\ntitle: A\n---\n',
    'page/b.md': '---\ntype: CollectionPage\ntitle: B\ncollection: events\npageSize: 0\n---\n',
    'page/two.md': '---\ntype: Article\ntitle: Two\n---\n\n{{ list author }}\n\n{{ list article limt=5 }}\n\n{{ list article limit=0 }}\n\n`{{ list code }}`\n',
  }), [
    'page/a.md: collection is missing',
    'page/b.md: collection names events, which is not a collection, or a series, of this site',
    'page/b.md: pageSize must be a whole number, from 1, not 0',
    'page/two.md: {{ list author }} names author, which is not a collection, or a series, of this site',
    'page/two.md: {{ list article limt=5 }} has limt=5, which is not an option, such as limit=5',
    'page/two.md: {{ list article limit=0 }} has limit=0, which is not an option, such as limit=5',
  ])
})

test('says which file has a YAML mistake', async (t) => {
  await assert.rejects(siteWith(t, { 'data/author.yml': 'ada: [' }), (error) => error instanceof SiteError && error.message.startsWith('data/author.yml: '))
})
