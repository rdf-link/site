import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test, type TestContext } from 'node:test'
import { FILE, PAGE as TERMS, SHACL, SITE as SITE_TERMS } from '@rdf-link/vocabulary'
import { COLLECTION, PAGE, SITE } from '../src/content/check.ts'
import { readSite } from '../src/content/mod.ts'
import { DEFAULT_TYPES, FORMATS, PUBLISHED, SEARCH_FILTERS, SiteError, type IDefaultPropertyEntry } from '../src/mod.ts'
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

/* The names of the properties of a vocabulary, which start in lowercase, as its classes don't */
const propertiesIn = (terms: Record<string, string>) => Object.keys(terms).filter((name) => /^[a-z]/.test(name)).sort()

test('has a check for every property of the vocabularies, and no other', () => {
  const { File, Format, NodeShape, PageDefaults, PropertyShape, Site, ...pageTypes } = DEFAULT_TYPES
  const propertiesOf = (types: (typeof Site)[]) => types.flatMap((type) => Object.keys(type?.property ?? {}))
  const declared = propertiesOf(Object.values(pageTypes))
  assert.deepEqual(propertiesOf([File, Format]).sort(), propertiesIn(FILE))
  /* type is RDF's own, a page's series is where data/page-series.yml lists it,
     whether it is bookmarked is known to its reader's browser, and a site's assets, pages and links are in files rather than config.yml. The targets of an override are SHACL's */
  assert.deepEqual(Object.keys(PageDefaults?.property ?? {}), ['override', 'targetClass', 'targetNode'])
  /* The format of a page is a term of the file ontology */
  assert.deepEqual([...new Set([...declared, ...Object.keys(COLLECTION), 'bookmarked', 'content', 'series'])].filter((key) => !['format', 'type'].includes(key)).sort(), propertiesIn(TERMS))
  assert.deepEqual([...Object.keys(Site?.property ?? {}), 'asset', 'link', 'notFoundPage', 'override', 'page'].sort(), propertiesIn(SITE_TERMS))
  assert.deepEqual(Object.keys(PAGE), Object.keys(DEFAULT_TYPES.Page?.property ?? {}))
  assert.deepEqual(Object.keys(SITE), Object.keys(Site?.property ?? {}))
})

/* What the published shapes say of a property of a class: its English name, and the most values it has */
function publishedOf(address: string, path: string): { name: string | undefined, maxCount: number | undefined }[] {
  const shapes = PUBLISHED.getSubjects(SHACL.targetClass, address, null)
  return shapes.flatMap((shape) => PUBLISHED.getObjects(shape, SHACL.property, null))
    .filter((property) => PUBLISHED.getObjects(property, SHACL.path, null).some(({ value }) => value === path))
    .map((property) => ({
      name: PUBLISHED.getObjects(property, SHACL.name, null).find((term) => 'language' in term && term.language === 'en')?.value,
      maxCount: PUBLISHED.getObjects(property, SHACL.maxCount, null).map(({ value }) => Number(value))[0],
    }))
}

test('declares what is written as the published shapes have it: its names, and what has one value', () => {
  for (const [name, type] of Object.entries(DEFAULT_TYPES)) {
    /* In SHACL: see the next test */
    if (['NodeShape', 'PropertyShape'].includes(name)) continue
    assert.ok([FILE, TERMS, SITE_TERMS].some((terms) => Object.values<string>(terms).includes(type.class)), type.class)
    for (const [key, { path, label, maxCount, uniqueLang, node, pattern, minInclusive, maxInclusive, message }] of Object.entries(type.property ?? {})) {
      if (key === 'type' || !path) continue
      if (node) assert.ok(DEFAULT_TYPES[node], node)
      if (pattern ?? minInclusive ?? maxInclusive) assert.ok(message, key)
      /* A collection and a page size are declared for any page, and checked by its type */
      const published = [type.class, TERMS.CollectionPage, TERMS.Page].map((address) => publishedOf(address, path)).find((found) => found.length > 0) ?? []
      assert.ok(published.length > 0, `${name} ${key}`)
      for (const { name: publishedName } of published) assert.equal(label, publishedName, `${name} ${key}`)
      /* One in each language is several values, and a list is one. A page has one collection, but
         the feed can have several, which its shape says in another way */
      const counts = published.map((one) => one.maxCount).filter((count) => count !== undefined)
      if (maxCount === 1 && !uniqueLang) assert.ok(counts.includes(1) || LANGUAGED.includes(key) || key === 'collection', `${name} ${key} has one value`)
      if (maxCount === undefined && counts.length > 0) assert.ok(LISTS.includes(key), `${name} ${key} has several values`)
    }
  }
  assert.deepEqual([...DEFAULT_TYPES.Site?.property?.searchFilter?.in ?? []].sort(), Object.keys(SEARCH_FILTERS).sort())
})

/* Written once, in the language of the page that shows it */
const LANGUAGED = ['title', 'description', 'authorBio']

/* Several values, in one list */
const LISTS = ['parent', 'page', 'headerNavigation', 'footerNavigation', 'searchFilter']

test('declares every key that declares a type, with its address in SHACL', () => {
  const { NodeShape, PropertyShape } = DEFAULT_TYPES
  const keysOf = (properties: Record<string, IDefaultPropertyEntry> | null | undefined): string[] =>
    Object.values(properties ?? {}).flatMap((property) => [...Object.keys(property), ...keysOf(property.property)])
  const types = Object.values(DEFAULT_TYPES)
  assert.deepEqual([...new Set(types.flatMap((type) => Object.keys(type)))].sort(), Object.keys(NodeShape!.property!).sort())
  assert.deepEqual([...new Set(types.flatMap(({ property }) => keysOf(property)))].sort(), Object.keys(PropertyShape!.property!).sort())

  const SHACL = 'http://www.w3.org/ns/shacl#'
  const others: Record<string, string> = { 'NodeShape class': `${SHACL}targetClass`, 'NodeShape subClassOf': 'http://www.w3.org/2000/01/rdf-schema#subClassOf', 'PropertyShape label': `${SHACL}name` }
  for (const [name, type] of Object.entries({ NodeShape, PropertyShape })) {
    assert.equal(type!.class, SHACL + name)
    for (const [key, { path }] of Object.entries(type!.property!)) assert.equal(path, others[`${name} ${key}`] ?? SHACL + key)
  }
})

test('has the formats of the vocabulary, but for its other terms', () => {
  const classes = ['File', 'Format']
  assert.deepEqual(Object.keys(FORMATS).sort(), Object.keys(FILE).filter((name) => /^[A-Z]/.test(name) && !classes.includes(name)).sort())
})

test('finds files that are not there, but for those elsewhere', async (t) => {
  assert.deepEqual(await problems(t, 'image: /img/none.jpg\nscript: [/js/a.js, /js/site-nav.js, https://example.com/none.js]', {
    'asset/img/my photo.png': '',
    'config.yml': 'url: https://example.org\nimage: /img/my%20photo.png\nlogo: /icon/favicon.svg#root\nfavicon: /none.ico\n',
    'data/author.yml': 'ada: { authorName: Ada, authorPicture: /img }\n',
    'data/link.yml': 'one: { url: /one, icon: "/none.svg#root" }\ntwo: { url: /two, icon: "/icon/rss.svg#root" }\n',
  }), [
    'config.yml: logo names /icon/favicon.svg, which is not a file in asset',
    'config.yml: favicon names /none.ico, which is not a file in asset',
    'data/author.yml: ada: authorPicture names /img, which is not a file in asset',
    'data/link.yml: one: icon names /none.svg, which is not a file in asset',
    'image names /img/none.jpg, which is not a file in asset',
  ])
})

test('takes the links of authors by name, or as pages, and not what they are the author of', async (t) => {
  assert.deepEqual(await problems(t, '', { 'data/author.yml': 'ada: { authorName: Ada, authorLink: [example, /one] }\nbob: { authorName: Bob, authorLink: https://example.org/bob, authorOf: /one }\n' }), [
    'data/author.yml: bob: authorLink names https://example.org/bob, which is not the address of a page on this site, or a link in data/link.yml',
    "data/author.yml: bob: authorOf can't be written, as it is worked out from the site's pages",
  ])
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
parent: /articles
priorVersion: [/two, { version: "1.0", url: /two }]
related: /two
status: Stable
tag: Ink
translation: { language: fr, url: https://example.com/fr }
version: "1.1"`), [])
})

test('has defaults that a site could write itself, for all it needs but its address', async (t) => {
  const written = await readFile(new URL('../src/config/config.yml', import.meta.url), 'utf8')
  assert.deepEqual(await problems(t, '', { 'config.yml': `${written}url: https://example.org\n` }), [])
  assert.deepEqual(await problems(t, '', { 'config.yml': 'url: https://example.org\n' }), [])
  assert.deepEqual(await problems(t, '', { 'config.yml': 'title:\n' }), ['config.yml: title is missing', 'config.yml: url is missing'])
})

test('has types of page for the feed and robots.txt, which are only in config.yml', async (t) => {
  const robots = (properties: string) => problems(t, '', { 'config.yml': `url: https://example.org\nrobots: { ${properties} }\n` })
  assert.deepEqual(await robots('allowedUserAgent: [Googlebot, Bingbot], disallowedUserAgent: "*"'), [])
  assert.deepEqual(await robots('allowedUserAgent: [gptbot, Bingbot], disallowedUserAgent: GPTBot'), ['config.yml: robots: gptbot is both an allowedUserAgent and a disallowedUserAgent'])
  assert.deepEqual(await problems(t, 'disallowedUserAgent: GPTBot', {
    'page/two.md': '---\ntype: RobotsPage\ntitle: Two\n---\n',
    'type/feed-page.yml': 'class: https://example.com/Feed\nsubClassOf: Page\n',
  }), [
    'type/feed-page.yml: FeedPage is already the name of a type that every site has',
    'disallowedUserAgent is not a property it can have',
    'page/two.md: type must be one of Article, CollectionPage, Documentation, FeedPage, Page, not "RobotsPage"',
  ])
})

test('takes descriptions in several languages, and icons and scripts that are files', async (t) => {
  const site = (config: string, page: string) => problems(t, page, { 'config.yml': `title: Test\nurl: https://example.org\n${config}\n` })
  assert.deepEqual(await site('description: { en: A, fr: B }\nimageDescription: { en: A }\nlogo: /a.svg#root\nfavicon: /a.ico\ntouchIcon: https://example.com/a.png', 'description: { en: A, fr: B }\nimageDescription: A\nscript: [/js/a.js, https://example.com/b.js]'), [])
  assert.deepEqual((await site('logo: a.svg\nfavicon: a.ico\ntouchIcon: a.png\ndescription: { french: A }', 'imageDescription: [A]\nscript: a.js')).map((problem) => problem.replace(/ an address on this site.*/, '')), [
    'config.yml: logo must be',
    'config.yml: favicon must be',
    'config.yml: touchIcon must be',
    'config.yml: description: french must be a language tag, such as en or pt-BR',
    'imageDescription must be text, not ["A"]',
    'script must be',
  ])
})

test('takes one title for each language, and stylesheets that are files', async (t) => {
  const site = (title: string, stylesheet: string, page: string) => problems(t, '', {
    'config.yml': `title: ${title}\nurl: https://example.org\nstylesheet: ${stylesheet}\n`,
    'page/one.md': `---\ntitle: ${page}\n---\n`,
  })
  assert.deepEqual(await site('{ en: Test, fr-CA: Essai }', '[/css/a.css, https://example.com/b.css]', '{ en: One, pt-BR: Um }'), [])
  assert.deepEqual(await site('{ english: Test, fr: 1 }', 'red', '{}'), [
    'config.yml: title: english must be a language tag, such as en or pt-BR',
    'config.yml: title: fr must be text, in quotes, not 1',
    'config.yml: stylesheet must be an address on this site, such as /img/photo.jpg, or a full one, such as https://example.org/photo.jpg, not "red"',
    'title must have at least 1 value, not 0',
  ])
  assert.deepEqual(await site('[Test, Essai]', '/a.css', 'One'), ['config.yml: title must be text, not ["Test","Essai"]'])
  await assert.rejects(siteWith(t, { 'page/one.md': '---\ntitle: { en: One, en: Two }\n---\n' }), /page\/one\.md: Map keys must be unique/)
})

test('names misspelled properties, and what they may be', async (t) => {
  assert.deepEqual(await problems(t, 'titel: One\ndateissued: 2026-01-01\ncolour: red'), [
    'titel is not a property it can have. Did you mean title?',
    'dateissued is not a property it can have. Did you mean dateIssued?',
    'colour is not a property it can have',
  ])
})

test('finds values of the wrong kind', async (t) => {
  assert.deepEqual(await problems(t, 'version: 1.0\ninFeed: "no"\nstatus: draft\noutlineMinLevel: 7\npageSize: 1.5\ntag: [Ink, 2026]\ncontribution: { author: ada }'), [
    'version must be text, in quotes, not 1',
    'inFeed must be true or false, not "no"',
    'status must be one of Draft, Stable, Archived, not "draft"',
    'outlineMinLevel must be a heading level, from 1 to 6, not 7',
    'pageSize must be a whole number, from 1, not 1.5',
    'tag must be text, in quotes, not 2026',
    'contribution: description is missing',
  ])
})

test('takes the formats that a page can have, with HTML', async (t) => {
  assert.deepEqual(await problems(t, 'format: [html, md, ttl]'), [])
  assert.deepEqual(await problems(t, 'format:'), [])
  assert.deepEqual(await problems(t, 'format: ttl'), ['format must have html, with any others'])
  assert.deepEqual(await problems(t, 'format: [html, pdf]'), ['format must be one of html, md, ttl, not "pdf"'])
  assert.deepEqual(await problems(t, '', { 'config.yml': 'url: https://example.org\nfeed: { format: html }\n' }), ['config.yml: feed: format is not a property it can have'])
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
    'config.yml': 'title: Test site\nurl: https://example.org/\nauthor: bob\ndisallowedUserAgent: GPTBot\npageDefaults: { override: [{ targetClass: Artcle }] }\nfeed: { url: /feed, collection: author }\nrobots: { url: /crawlers.txt, disalowedUserAgent: GPTBot }\n',
    'data/author.yml': 'ada:\n  authorBio: A name is needed.\n',
    'data/collection.yml': 'article:\n  title: Articles\n  url: articles\n  memberType: Articles\n',
    'data/link.yml': 'feed:\n  url: feed.xml\nmap:\n  url: /sitemap.xml\nother:\n  title: Other\nnone:\ntop:\nseries:\n  icn: /series.svg\n',
    'data/page-series.yml': 'My series:\n',
  }), [
    'config.yml: url must be a full address without a / at its end, such as https://example.org, not "https://example.org/"',
    'config.yml: author names bob, which is not an author in data/author.yml',
    'config.yml: disallowedUserAgent is not a property it can have',
    'config.yml: pageDefaults: override: targetClass must be one of Article, CollectionPage, Documentation, not "Artcle"',
    'config.yml: feed: url must be the address of a file on this site, such as /feed.xml, not "/feed"',
    'config.yml: feed: collection names author, which is not a collection of pages, or a series, of this site',
    'config.yml: robots: url must be /robots.txt, not "/crawlers.txt"',
    'config.yml: robots: disalowedUserAgent is not a property it can have. Did you mean disallowedUserAgent?',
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
    'type/event.yml': 'class: Event\nproperty:\n  title: { path: https://schema.org/name, datatype: Text }\n  start-date: { path: https://schema.org/startDate, datatype: Date }\n  seats: { datatype: Whole }\n  venue: { path: https://example.com/venue }\n  talk: { path: https://example.com/talk, datatype: Text, class: Page }\n',
    'type/my_place.yml': 'class: https://schema.org/Place\n',
    'data/event.yml': 'launch: { title: Launch, seats: 3 }\n',
    'template/party.js': 'export const party = 1\n',
  }), [
    'type/article.yml: Article is already the name of a type that every site has',
    'type/event.yml: class must be a full address, such as https://example.org/, not "Event"',
    'type/event.yml: property: title is a property that every type has already',
    'type/event.yml: property: start-date must be a name of letters and digits, starting with a lowercase letter',
    'type/event.yml: property: seats: path is missing',
    'type/event.yml: property: seats: datatype must be one of Boolean, Date, File, Integer, Markdown, Number, Text, Url, not "Whole"',
    'type/event.yml: property: venue: datatype is missing, or class',
    'type/event.yml: property: talk: has both a datatype and a class, and can only have one',
    'type/my_place.yml: its name must have only lowercase letters, digits and hyphens, such as music-event.yml',
    'template/party.js: its type is missing, in type/party.yml, or a page with template: party',
    'template/party.js: must export a function by default',
  ])
  assert.deepEqual(await problems(t, '', {
    ...collection,
    'type/event.yml': 'class: https://schema.org/Event\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date, minCount: 1, maxCount: 1 }\n  page: { path: https://example.com/page, class: Page }\n  seats: { path: https://example.com/seats, datatype: Number, maxCount: 1 }\n',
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

test('takes as many values as minCount and maxCount say, and any number without them', async (t) => {
  const event = (counts: string, entry: string) => problems(t, '', {
    'data/collection.yml': 'event: { title: Events, memberType: Event }\n',
    'type/event.yml': `class: https://schema.org/Event\nproperty:\n  speaker: { path: https://example.com/speaker, datatype: Text${counts} }\n`,
    'data/event.yml': `launch: { title: Launch${entry} }\n`,
  })
  for (const entry of ['', ', speaker: Ada', ', speaker: [Ada, Bob, Eve]']) assert.deepEqual(await event('', entry), [])
  const counts = ', minCount: 2, maxCount: 3'
  assert.deepEqual(await event(counts, ', speaker: [Ada, Bob]'), [])
  assert.deepEqual(await event(counts, ''), ['data/event.yml: launch: speaker is missing'])
  assert.deepEqual(await event(counts, ', speaker: Ada'), ['data/event.yml: launch: speaker must have at least 2 values, not 1'])
  assert.deepEqual(await event(counts, ', speaker: [A, B, C, D]'), ['data/event.yml: launch: speaker must have at most 3 values, not 4'])
  assert.deepEqual(await event(', minCount: 1', ', speaker: []'), ['data/event.yml: launch: speaker must have at least 1 value, not 0'])
  assert.deepEqual(await event(', maxCount: 1', ', speaker: [Ada]'), ['data/event.yml: launch: speaker must be text, not ["Ada"]'])
  assert.deepEqual(await event(', minCount: 3, maxCount: 2', ''), [
    'type/event.yml: property: speaker: minCount, 3, is more than maxCount, 2',
    'data/event.yml: launch: speaker is missing',
  ])
  assert.deepEqual(await event(', minCount: true, maxCount: 0', ', speaker: Ada'), [
    'type/event.yml: property: speaker: minCount must be a whole number, from 0, not true',
    'type/event.yml: property: speaker: maxCount must be a whole number, from 1, not 0',
  ])
})

test("finds mistakes in pages of the site's own types, and in their types", async (t) => {
  assert.deepEqual(await problems(t, 'servings: 2', {
    'type/documentation.yml': 'class: https://example.com/Documentation\nsubClassOf: Page\n',
    'type/event.yml': 'class: https://schema.org/Event\nsubClassOf: Article\n',
    'type/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  servings: { path: https://example.com/servings, datatype: Number, minCount: 1, maxCount: 1 }\n  tag: { path: https://example.com/tag, datatype: Text }\n  content: { path: https://example.com/content, datatype: Text }\n  time: { path: https://example.com/time, title: Time, datatype: Text }\n',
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

test('takes page defaults, with overrides that say which pages they are for, and agree', async (t) => {
  const defaults = (properties: string) => problems(t, '', { 'config.yml': `url: https://example.org\npageDefaults: { ${properties} }\n` })
  assert.deepEqual(await defaults('language: en, status:, override: [{ targetClass: [Article, Documentation], inFeed: true }, { targetClass: Article, status: Stable }, { targetNode: /one, inFeed: false }]'), [])
  assert.deepEqual(await defaults('override: { inFeed: true }'), ['config.yml: pageDefaults: override: targetClass is missing, or targetNode'])
  assert.deepEqual(await defaults('override: { targetClass: Page, inFeed: true }'), ["config.yml: pageDefaults: override: targetClass can't be Page, as every page is one: set its properties in pageDefaults itself"])
  assert.deepEqual(await defaults('override: { targetNode: /none, inFeed: true }'), ['config.yml: pageDefaults: override: targetNode names /none, which is not a page on this site'])
  assert.deepEqual(await defaults('override: [{ targetClass: Article, inFeed: true }, { targetClass: [Article, Documentation], inFeed: false }]'), ['config.yml: pageDefaults: override sets inFeed for Article more than once'])
  assert.deepEqual(await defaults('targetClass: Article'), ['config.yml: pageDefaults: targetClass is not a property it can have'])
})

test('needs a config.yml', async (t) => {
  await assert.rejects(readSite(t.name), /config\.yml is missing/)
})
