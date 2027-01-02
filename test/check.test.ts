import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import { DataFactory, Parser, Store } from 'n3'
import { parse, stringify } from 'yaml'
import { problemsInTypes, Types } from '../src/model/mod.ts'
import { BASE, readLayers, typesIn } from '../src/read/mod.ts'
import { loadSite, render, SiteError } from '../src/mod.ts'
import { FILE, PAGE as TERMS, RESOURCE, SITE as SITE_TERMS } from '../src/vocabulary/mod.ts'
import { folderWith, siteWith } from './fixture.ts'

/* The problems found with an article that has the front matter given */
async function problems(t: TestContext, frontMatter: string, files: Record<string, string> = {}): Promise<string[]> {
  try {
    render(await siteWith(t, { 'page/one.md': `---\ntype: Article\ntitle: One\n${frontMatter}\n---\n`, ...files }))
    return []
  } catch (error) {
    assert.ok(error instanceof SiteError, String(error))
    const [first = '', ...found] = error.message.split('\n')
    assert.match(first, /^The site has \d+ problems?:$/, error.message)
    return found.map((line) => line.replace(/^- (page\/one\.md: )?/, ''))
  }
}

/* The names of the properties of a vocabulary, which start in lowercase, as its classes don't */
const propertiesIn = (terms: Record<string, string>) => Object.keys(terms).filter((name) => /^[a-z]/.test(name)).sort()

const base = await readLayers(BASE)

test('has a model for every class of the vocabularies, with every property', () => {
  const { problems: found, sources } = typesIn(base)
  assert.deepEqual([...found, ...base.flatMap((layer) => layer.problems), ...problemsInTypes(sources)], [])
  const types = new Types(sources).all
  const paths = new Set(types.flatMap(({ added }) => added.map(({ path: address }) => address)))
  const missingIn = (terms: Record<string, string>) => propertiesIn(terms).filter((name) => !paths.has(terms[name]!))
  /* The pages of an author are those that name them, and those that are bookmarked are known to their
     reader's browser */
  assert.deepEqual([FILE, TERMS, RESOURCE, SITE_TERMS].map(missingIn), [[], ['authorOf', 'bookmarked'], [], []])
  assert.deepEqual(types.filter(({ isOwn }) => isOwn), [])
})

test('says of each type what the ontologies do', () => {
  const ontologies = new Store(['file', 'page', 'resource', 'site'].flatMap((name) => new Parser().parse(readFileSync(new URL(`../ontology/${name}.trig`, import.meta.url), 'utf8')))
    .map(({ subject, predicate, object }) => DataFactory.quad(subject, predicate, object)))
  const NAMESPACE = 'https://ns.rdf.link/'
  const said = (address: string, term: string) => ontologies.getObjects(address, `http://www.w3.org/2000/01/rdf-schema#${term}`, null).map(({ value }) => value).filter((value) => value.startsWith(NAMESPACE) || value.endsWith('/skos/core#Concept'))
  for (const type of new Types(typesIn(base).sources).all) {
    if (!type.class.startsWith(NAMESPACE)) continue
    assert.deepEqual(type.parents.map((parent) => parent.class).sort(), said(type.class, 'subClassOf').sort(), type.name)
    for (const { name, path: address } of type.added) for (const domain of said(address, 'domain')) assert.equal(domain, type.class, `${type.name}: ${name}`)
  }
})

test('has every term of the ontologies in the vocabulary, and no other', () => {
  for (const [name, terms] of Object.entries({ file: FILE, page: TERMS, resource: RESOURCE, site: SITE_TERMS })) {
    const namespace = `https://ns.rdf.link/${name}/`
    const defined = new Parser().parse(readFileSync(new URL(`../ontology/${name}.trig`, import.meta.url), 'utf8'))
      .filter(({ predicate, subject }) => predicate.value.endsWith('#isDefinedBy') && subject.value !== namespace).map(({ subject }) => subject.value)
    assert.deepEqual(Object.values(terms).sort(), defined.sort(), name)
    for (const [key, address] of Object.entries(terms)) assert.equal(address, namespace + key)
  }
})

test('finds dates of publication that are not in order, or several', async (t) => {
  assert.deepEqual(await problems(t, 'publishStartDate: 2026-01-02\npublishEndDate: 2026-01-02'), ['publishEndDate, 2026-01-02, is not after publishStartDate, 2026-01-02'])
  assert.deepEqual(await problems(t, 'isPublished: [true, false]'), ['isPublished must have a single value'])
})

test('has the formats of the vocabulary, but for its other terms', () => {
  const classes = ['File', 'Format']
  const formats = base.flatMap(({ written }) => written).filter(({ type }) => type === 'Format').map(({ name }) => name)
  assert.deepEqual(formats.sort(), Object.keys(FILE).filter((name) => /^[A-Z]/.test(name) && !classes.includes(name)).sort())
})

test('finds files that are not there, but for those elsewhere', async (t) => {
  assert.deepEqual((await problems(t, 'image: /img/none.jpg\nscript: [/js/a.js, /js/site-nav.js, https://example.com/none.js]', {
    'asset/img/my photo.png': '',
    'site.yml': 'url: https://example.org\nimage: /img/my%20photo.png\nfavicon: /none.ico\n',
    'data/author.yml': 'ada: { authorName: Ada, authorPicture: /img }\n',
    'data/reference.yml': 'one: { target: /one, icon: /none.svg }\ntwo: { target: /two, icon: /icon/rss.svg }\n',
  })).sort(), [
    'data/author.yml: ada: authorPicture names /img, which is not on this site',
    'data/reference.yml: one: icon names /none.svg, which is not on this site',
    'image names /img/none.jpg, which is not on this site',
    'site.yml: favicon names /none.ico, which is not on this site',
  ])
})

test('finds files that nothing publishes, or that have no source', async (t) => {
  const folder = await folderWith(t, { 'data/asset.yml': '/a.txt: { source: a.txt }\nb.txt: { source: asset/a.css }\n/c.txt:\n  source:\n/js/none.js: { source: none }\n' })
  await writeFile(path.join(folder, 'asset/lost.png'), '')
  await assert.rejects(loadSite(folder), (error: Error) => {
    assert.deepEqual(error.message.split('\n').slice(1), [
      '- data/asset.yml: /a.txt: its source, a.txt, is not there',
      '- data/asset.yml: b.txt: must be an address, such as /img/photo.jpg',
      '- data/asset.yml: /c.txt: source is missing',
      '- data/asset.yml: /js/none.js: its source, none, is not there',
      "- asset/lost.png: nothing says where it is published, as in /lost.png: { source: asset/lost.png }",
    ])
    return true
  })
})

test('takes the links of authors, and not what they are the author of', async (t) => {
  const authors = (properties: string) => problems(t, '', { 'data/author.yml': `ada: { authorName: Ada, authorLink: [link:example, /one, two] }\nbob: { authorName: Bob${properties} }\n` })
  assert.deepEqual(await authors(', authorLink: https://example.org/bob'), ['data/author.yml: bob: authorLink names /bob, which is not on this site'])
  assert.deepEqual(await authors(', authorOf: /one'), ['data/author.yml: bob: authorOf is not a property it can have'])
})

test('takes every property written as it should be', async (t) => {
  assert.deepEqual(await problems(t, `
about: https://www.wikidata.org/entity/Q54837
author: ada
citation: [link:example, /two]
contribution: { author: ada, description: Review }
dateIssued: 2026-12-21T10:00:00+01:00
dateModified: 2026-12-22
headingStyle: Numbered
language: pt-BR
outlineMaxLevel:
breadcrumb: /articles
priorVersion: [/two, { versionNumber: "1.0", url: /two }]
related: /two
status: Stable
tag: Ink
translation: { language: fr, url: https://example.com/fr }
versionNumber: "1.1"`), [])
})

test('has defaults that a site could write itself, for all it needs but its address', async (t) => {
  /* All but its types, whose files are its own */
  const { type, ...settings } = parse(await readFile(new URL('../src/default/site.yml', import.meta.url), 'utf8'))
  assert.ok(type)
  assert.deepEqual(await problems(t, '', { 'site.yml': stringify({ ...settings, url: 'https://example.org' }) }), [])
  assert.deepEqual(await problems(t, '', { 'site.yml': 'url: https://example.org\n' }), [])
  assert.deepEqual(await problems(t, '', { 'site.yml': 'title:\nurl: https://example.org\n' }), ['page/index.md: title: A page must have a title.', 'site.yml: title: A site must have a title.'])
  for (const url of ['', 'example.org', 'https://example.org/', 'https://example.org/notes']) {
    assert.deepEqual(await problems(t, '', { 'site.yml': `url: ${url}\n` }), ['site.yml: url must be the address of the site, without a path, such as https://example.org'], url)
  }
})

test('has types of page for the feed and robots.txt, which are only in data/page.yml', async (t) => {
  const robots = (properties: string) => problems(t, '', { 'data/page.yml': `/robots.txt: { ${properties} }\n` })
  assert.deepEqual(await robots('allowedUserAgent: [Googlebot, Bingbot], disallowedUserAgent: "*"'), [])
  assert.deepEqual(await robots('allowedUserAgent: [gptbot, Bingbot], disallowedUserAgent: GPTBot'), ['/robots.txt: gptbot is both an allowedUserAgent and a disallowedUserAgent'])
  assert.deepEqual(await problems(t, '', {
    'page/two.md': '---\ntype: RobotsPage\ntitle: Two\n---\n',
    'model/feed-page.yml': 'class: https://example.com/Feed\nsubClassOf: Page\n',
  }), ["site.yml: type: FeedPage has a model in the base already, so it can't have another"])
  assert.deepEqual(await problems(t, '', { 'page/two.md': '---\ntype: RobotsPage\ntitle: Two\n---\n' }), ['page/two.md: type must be one of Page, Article, CollectionPage, Documentation, not "RobotsPage"'])
})

test('takes descriptions in several languages, and icons and scripts that are files', async (t) => {
  const site = (config: string, page: string) => problems(t, page, { 'site.yml': `title: Test\nurl: https://example.org\n${config}\n` })
  assert.deepEqual(await site('description: { en: A, fr: B }\nimageDescription: { en: A }\nlogo: /a.svg\nfavicon: a.ico\ntouchIcon: https://example.com/a.png', 'description: { en: A, fr: B }\nimageDescription: A\nscript: [/js/a.js, https://example.com/b.js]'), [])
  assert.deepEqual(await site('logo: a file.svg\ndescription: { fr: 1 }', 'imageDescription: true\nscript: 3'), [
    'site.yml: logo must be an address, or a name, without spaces, not "a file.svg"',
    'site.yml: description must be text, or text by the tags of its languages, such as en, not {"fr":1}',
    'imageDescription must be text, in quotes, not true',
    'script must be an address, or a name, without spaces, not 3',
  ])
})

test('takes one title for each language', async (t) => {
  const site = (title: string, page: string) => problems(t, '', {
    'site.yml': `title: ${title}\nurl: https://example.org\n`,
    'page/one.md': `---\ntitle: ${page}\n---\n`,
  })
  assert.deepEqual(await site('{ en: Test, fr-CA: Essai }', '{ en: One, pt-BR: Um }'), [])
  assert.deepEqual(await site('Test', '{}'), ['title: A page must have a title.'])
  assert.match((await site('[Test, Essai]', 'One')).join(), /site\.yml: title must have a single value/)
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
  assert.deepEqual(await problems(t, 'versionNumber: 1.0\ninFeed: "no"\noutlineMinLevel: 2.5\ntag: [Ink, 2026]\ncontribution: { author: ada, titel: A }'), [
    'versionNumber must be text, in quotes, not 1',
    'inFeed must be true or false, not "no"',
    'outlineMinLevel must be a whole number, not 2.5',
    'tag must be text, in quotes, not 2026',
    'contribution: titel is not a property it can have. Did you mean title?',
  ])
  assert.deepEqual(await problems(t, '', { 'page/two.md': '---\ntype: CollectionPage\ntitle: Two\ncollection: article\npageSize: 1.5\n---\n' }), ['page/two.md: pageSize must be a whole number, from 1, not 1.5'])
  /* Only a collection page has it */
  assert.deepEqual(await problems(t, 'pageSize: 5'), ['pageSize is not a property it can have'])
  assert.deepEqual((await problems(t, 'status: draft\noutlineMinLevel: 7\ncontribution: { description: Review }')).sort(), [
    'contribution: A contribution must have a single author, and a description.',
    'contribution: author: An author must be described as one, with an address.',
    'outlineMinLevel must be 6 or less (7)',
    'status must be one of Archived, Draft, Stable (draft)',
  ])
})

test('takes the formats that a page can have, with HTML', async (t) => {
  assert.deepEqual(await problems(t, 'format: [html, md, ttl]'), [])
  assert.deepEqual(await problems(t, 'format:'), [])
  assert.deepEqual(await problems(t, 'format: ttl'), ['format must have html, with any others'])
  assert.deepEqual(await problems(t, 'format: [html, pdf]'), ['format must be one of html, md, ttl, not "pdf"'])
})

test('takes images here, by address or by name, or elsewhere', async (t) => {
  for (const image of ['/img/one.jpg', 'img/one.jpg', 'https://example.com/one.jpg']) assert.deepEqual(await problems(t, `image: ${image}`), [], image)
})

test('finds dates that are not, and in the wrong order', async (t) => {
  for (const date of ['yesterday', '2026-02-30', '2026-13-01', '2026-1-1', '2026-01-01T10:00', '2026-01-01T25:00:00Z']) {
    const [problem] = await problems(t, `dateIssued: ${date}`)
    assert.match(problem ?? '', /^dateIssued must be a date/, date)
  }
  assert.deepEqual(await problems(t, 'dateIssued: 2026-01-02\ndateModified: 2026-01-01T23:00:00Z'),
    ['dateModified, 2026-01-01T23:00:00Z, is before dateIssued, 2026-01-02'])
})

test('finds authors, pages and references that are not there', async (t) => {
  assert.deepEqual((await problems(t, 'author: bob\nbreadcrumb: [/missing]\nrelated: [/two, nowhere, /feed.xml, /404, link:none]')).sort(), [
    'author names bob, which is not on this site',
    'breadcrumb names /missing, which is not on this site',
    'related names /nowhere, which is not on this site',
    'related names link:none, which is not on this site',
  ])
})

test('checks the other files, and lists the problems of all', async (t) => {
  assert.deepEqual(await problems(t, 'titel: One', {
    'site.yml': 'title: Test site\nurl: https://example.org\nnamespaceUri: https://example.com/\npageDefaults: { override: [{ targetClass: Artcle }] }\n',
    'data/author.yml': 'ada:\n  authorNam: Ada\n',
    'data/collection.yml': 'article:\n  title: Articles\n  colour: red\n  memberType: Articles\n',
    'data/reference.yml': 'other:\n  title: Other\nseries:\n  icn: /series.svg\n',
    'data/page.yml': '/robots.txt: { disalowedUserAgent: GPTBot }\n/two/: { title: Two }\n',
    'data/page-series.yml': 'My series:\n  title: Mine\n',
  }).then((found) => found.map((problem) => problem.replace(/(memberType must be one of).*/, '$1'))), [
    'site.yml: pageDefaults: override: targetClass must be one of Article, CollectionPage, Documentation, FeedPage, RobotsPage, not "Artcle". Did you mean Article?',
    'site.yml: namespaceUri must be https://example.org/, which is where its pages are',
    'titel is not a property it can have. Did you mean title?',
    'data/author.yml: ada: authorNam is not a property it can have. Did you mean authorName?',
    'data/reference.yml: other: target is missing',
    'data/reference.yml: series: icn is not a property it can have. Did you mean icon?',
    'data/page-series.yml: My series: must be a name without spaces',
    'data/collection.yml: article: colour is not a property it can have',
    'data/collection.yml: article: memberType must be one of',
    'data/page.yml: /robots.txt: disalowedUserAgent is not a property it can have. Did you mean disallowedUserAgent?',
    'data/page.yml: /two/: url must be an address on this site, such as /articles, not "/two/"',
  ])
})

test("finds mistakes in collections, and in the site's own data", async (t) => {
  assert.deepEqual(await problems(t, '', {
    'data/collection.yml': 'event: { title: Events, memberType: Event }\nplace: { title: Places, memberType: Place }\n',
    'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: Describable\n',
    'data/event.yml': 'launch: { titel: Launch }\n',
    'data/page-series.yml': 'event: { title: Events, page: /two }\n',
  }).then((found) => found.map((problem) => problem.replace(/(memberType must be one of).*/, '$1'))), [
    'data/page-series.yml: event: is already the name of a collection',
    'data/collection.yml: place: memberType must be one of',
    'data/event.yml: launch: titel is not a property it can have. Did you mean title?',
  ])
  assert.deepEqual(await problems(t, '', { 'data/person.yml': 'ada: { title: Ada }\n' }), ['site.yml: type: Person needs a model, such as model/event.yml, as Person is not a type of the base'])
  await assert.rejects(siteWith(t, { 'data/event.yml': 'launch: Launch\n' }), /data\/event\.yml: launch must have properties, by name/)
})

test("finds mistakes in the site's own types, their entries and templates", async (t) => {
  const collection = { 'data/collection.yml': 'event: { title: Events, memberType: Event }\n', 'data/event.yml': 'launch: { title: Launch }\n' }
  assert.deepEqual(await problems(t, '', {
    ...collection,
    'model/article.yml': 'class: https://schema.org/Article\n',
    'model/event.yml': 'class: Event\nsubClassOf: Describable\nproperty:\n  title: { path: https://schema.org/name, datatype: Text }\n  start-date: { path: https://schema.org/startDate, datatype: Date }\n  seats: { path: seats, datatype: Whole }\n  venue: { path: https://example.com/venue }\n  talk: { path: https://example.com/talk, datatype: Text, class: Page }\n',
    'model/my_place.yml': 'class: https://schema.org/Place\n',
  }), [
    "site.yml: type: Article has a model in the base already, so it can't have another",
    'model/event.yml: class must be a full address, such as https://schema.org/Event',
    "model/event.yml: property: title: it has this from Describable already, so it can't have another path",
    "model/event.yml: property: title: it has this from Describable already, so it can't have another datatype",
    'model/event.yml: property: start-date: must be a name of letters and digits, starting with a lowercase letter',
    'model/event.yml: property: seats: path must be a full address, such as https://schema.org/startDate',
    'model/event.yml: property: seats: datatype must be one of Boolean, Date, Integer, Json, LangString, Language, Markdown, Number, PositiveInteger, Text, Url, not "Whole"',
    'model/event.yml: property: venue: needs a datatype or a class, and only one of them',
    'model/event.yml: property: talk: needs a datatype or a class, and only one of them',
    'model/my_place.yml: its name, My_place, must have only letters and digits, and start with a capital letter, such as MusicEvent',
  ])
  await assert.rejects(siteWith(t, { 'template/party.js': 'export const party = 1\n' }), /template\/party\.js must export a function by default/)
  assert.deepEqual(await problems(t, '', {
    ...collection,
    'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: [Describable, Identifiable]\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date, minCount: 1, maxCount: 1 }\n  page: { path: https://example.com/page, class: Page }\n  seats: { path: https://example.com/seats, datatype: Number, maxCount: 1 }\n',
    'data/event.yml': 'launch: { title: Launch, seats: many }\nparty: { title: Party, startDate: March, place: London }\n',
  }), [
    'data/event.yml: launch: seats must be a number, not "many"',
    'data/event.yml: party: startDate must be a date, such as 2026-12-21 or 2026-12-21T16:30:00Z, not "March"',
    'data/event.yml: party: place is not a property it can have. Did you mean page?',
  ])
})

test('takes as many values as minCount and maxCount say, and any number without them', async (t) => {
  const event = (counts: string, entry: string) => problems(t, '', {
    'data/collection.yml': 'event: { title: Events, memberType: Event }\n',
    'model/event.yml': `class: https://schema.org/Event\nsubClassOf: [Describable, Identifiable]\nproperty:\n  speaker: { path: https://example.com/speaker, datatype: Text${counts} }\n`,
    'data/event.yml': `launch: { title: Launch${entry} }\n`,
  })
  for (const entry of ['', ', speaker: Ada', ', speaker: [Ada, Bob, Eve]']) assert.deepEqual(await event('', entry), [])
  const counts = ', minCount: 2, maxCount: 3'
  assert.deepEqual(await event(counts, ', speaker: [Ada, Bob]'), [])
  for (const entry of ['', ', speaker: Ada', ', speaker: [A, B, C, D]']) assert.match((await event(counts, entry)).join(), /^data\/event\.yml: launch: speaker must have [234] values (or more|at most)$/)
  assert.deepEqual(await event(', maxCount: 1', ', speaker: [Ada]'), [])
  assert.deepEqual(await event(', minCount: 3, maxCount: 2', ''), ['model/event.yml: property: speaker: minCount, 3, is more than maxCount, 2'])
  assert.deepEqual(await event(', minCount: true, maxCount: 0', ''), [
    'model/event.yml: property: speaker: minCount must be a whole number, from 0',
    'model/event.yml: property: speaker: maxCount must be a whole number, from 1',
    'model/event.yml: property: speaker: minCount, true, is more than maxCount, 0',
  ])
})

test("finds mistakes in pages of the site's own types, and in their types", async (t) => {
  assert.deepEqual((await problems(t, '', {
    'model/documentation.yml': 'class: https://example.com/Documentation\nsubClassOf: Page\n',
    'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: Party\n',
    'model/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  tag: { path: https://example.com/tag, datatype: Text }\n  time: { path: https://example.com/time, title: Time, datatype: Text }\n',
  })).map((problem) => problem.replace(/(subClassOf must be one of).*/, '$1')), [
    "site.yml: type: Documentation has a model in the base already, so it can't have another",
    'model/event.yml: subClassOf must be one of',
    "model/recipe.yml: property: tag: it has this from Taggable already, so it can't have another path",
    "model/recipe.yml: property: tag: it has this from Taggable already, so it can't have another datatype",
    'model/recipe.yml: property: time: title is not a property it can have',
  ])
  assert.deepEqual(await problems(t, 'servings: 2', {
    'model/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  servings: { path: https://example.com/servings, datatype: Number, minCount: 1, maxCount: 1 }\n',
    'page/party.md': '---\ntype: Event\ntitle: Party\n---\n',
    'page/tart.md': '---\ntype: Recipe\ntitle: Tart\nservings: many\nauthor: ada\n---\n',
  }), [
    'servings is not a property it can have',
    'page/party.md: type must be one of Page, Article, CollectionPage, Documentation, Recipe, not "Event"',
    'page/tart.md: servings must be a number, not "many"',
  ])
  assert.match((await problems(t, '', {
    'model/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  servings: { path: https://example.com/servings, datatype: Number, minCount: 1, maxCount: 1 }\n',
    'page/cake.md': '---\ntype: Recipe\ntitle: Cake\n---\n',
  })).join(), /^page\/cake\.md: servings is missing$/)
})

test('finds collections and templates that are not there', async (t) => {
  assert.deepEqual((await problems(t, '', {
    'page/a.md': '---\ntype: CollectionPage\ntitle: A\n---\n',
    'page/b.md': '---\ntype: CollectionPage\ntitle: B\ncollection: events\n---\n',
  })).sort(), [
    'page/a.md: A collection page must show a single collection, or series, unless it is a feed.',
    'page/b.md: collection names events, which is not on this site',
  ])
  assert.deepEqual(await problems(t, 'template: hero'), [
    'template names hero, which is not one of article, articles, authors, bookmarks, changelog, collection, favicon, feed, html, list, manifest, md, page, robots, series, service-worker, shapes, sitemap, ttl',
  ])
  assert.deepEqual(await problems(t, '', {
    'page/two.md': '---\ntype: Article\ntitle: Two\n---\n\n{{ list authors }}\n\n{{ list article limt=5 }}\n\n{{ list article limit=0 }}\n\n{{ lst article }}\n\n`{{ list code }}`\n',
  }), [
    'page/two.md: lists authors, which is not a collection, or a series, of this site',
    'page/two.md: lists article with limt, but only limit can follow its name',
    'page/two.md: lists article with limit=0, which must be a whole number, from 1',
    'page/two.md: names the template lst, which is not one of article, articles, authors, bookmarks, changelog, collection, favicon, feed, html, list, manifest, md, page, robots, series, service-worker, shapes, sitemap, ttl. Did you mean list?',
  ])
})

test('says which file has a YAML mistake', async (t) => {
  await assert.rejects(siteWith(t, { 'data/author.yml': 'ada: [' }), (error) => error instanceof SiteError && error.message.includes('\n- data/author.yml: '))
})

test('finds the mistakes of every file at once', async (t) => {
  /* Those of files that can't be read */
  await assert.rejects(siteWith(t, { 'data/author.yml': 'ada: [', 'page/two.md': 'Second.', 'page/help.md': '---\n- x\n---\n', 'template/broken.js': 'export default 1' }), (error: Error) => {
    for (const file of ['data/author.yml', 'page/two.md', 'page/help.md', 'template/broken.js']) assert.ok(error.message.includes(`\n- ${file}`), `${file} in ${error.message}`)
    return true
  })
  /* Those that a file shows, with those that only the RDF does, once each */
  assert.deepEqual((await problems(t, 'inFeed: maybe\nstatus: Draft', { 'data/author.yml': 'ada: { authorBio: Hi }\n' })).sort(),
    ['data/author.yml: ada: authorName is missing', 'inFeed must be true or false, not "maybe"'])
})

test('says which file has a language, or a prefix, that RDF has no place for', async (t) => {
  assert.deepEqual(await problems(t, 'language: British English'), ['language must be the tag of a language, such as en or pt-BR, not "British English"'])
  assert.deepEqual(await problems(t, 'description: { "not a tag": Hello }'), ['description must be text, or text by the tags of its languages, such as en, not {"not a tag":"Hello"}'])
  assert.deepEqual(await problems(t, '', { 'site.yml': 'url: https://example.org\nnamespacePrefix: my site\n' }), ['site.yml: namespacePrefix must be letters, digits and hyphens, starting with a letter, not "my site"'])
})

test('gives a property the address of its name, after that of the class, without a path', async (t) => {
  const { types } = await siteWith(t, {
    'model/event.yml': 'class: https://example.com/terms#Event\nsubClassOf: Describable\nproperty: { startDate: { datatype: Date }, place: { path: "https://schema.org/location", datatype: Text } }\n',
    'data/event.yml': 'launch: { title: Launch }\n',
  })
  assert.deepEqual(types.get('Event')!.own.map(({ path: address }) => address), ['https://example.com/terms#startDate', 'https://schema.org/location'])
})

test('knows which of its own templates nothing uses', async (t) => {
  const site = await siteWith(t, { 'template/one.js': 'export default () => ""', 'template/spare.js': 'export default () => ""', 'page/two.md': '---\ntitle: Two\ntemplate: one\n---\n' })
  render(site)
  assert.deepEqual([...site.unusedTemplates], ['spare'])
})

test('takes page defaults, with overrides that say which pages they are for, and agree', async (t) => {
  const defaults = (properties: string) => problems(t, '', { 'site.yml': `url: https://example.org\npageDefaults: { ${properties} }\n` })
  assert.deepEqual(await defaults('language: en, status:, override: [{ targetClass: [Article, Documentation], inFeed: true }, { targetClass: Article, status: Stable }, { targetNode: /one, inFeed: false }]'), [])
  assert.deepEqual(await defaults('override: { inFeed: true }'), ['site.yml: pageDefaults: override: targetClass is missing, or targetNode, or targetSubjectsOf'])
  assert.deepEqual(await defaults('override: { targetSubjectsOf: versionOff, inFeed: true }'), ['site.yml: pageDefaults: override: targetSubjectsOf names versionOff, which is not a property of a page. Did you mean versionOf?'])
  assert.deepEqual(await defaults('override: { targetClass: Page, inFeed: true }'), ['site.yml: pageDefaults: override: targetClass must be one of Article, CollectionPage, Documentation, FeedPage, RobotsPage, not "Page"'])
  assert.deepEqual(await defaults('override: { targetNode: /none, inFeed: true }'), ['site.yml: pageDefaults: override: targetNode names /none, which is not a page on this site'])
  assert.deepEqual(await defaults('override: [{ targetClass: Article, inFeed: true }, { targetClass: [Article, Documentation], inFeed: false }]'), ['site.yml: pageDefaults: override sets inFeed for Article more than once'])
  assert.deepEqual(await defaults('targetClass: Article'), ['site.yml: pageDefaults: targetClass is not a property it can have'])
})

test('needs a site.yml', async (t) => {
  await assert.rejects(readLayers(t.name), /site\.yml is missing/)
})

test('finds links in Markdown that name nothing', async (t) => {
  await assert.rejects(async () => render(await siteWith(t, {
    'data/author.yml': 'ada: { authorName: Ada, authorBio: "[Me][nobody]" }\n',
    'page/one.md': '---\ntitle: One\n---\n\n[An example][exmaple], `[code][a]` and \\[text][b]\n',
  })), (error: Error) => {
    assert.match(error.message, /page\/one\.md: \[An example\]\[exmaple\] .*exmaple/)
    assert.match(error.message, /data: \[Me\]\[nobody\] .*nobody/)
    assert.equal(error.message.match(/^- /gm)?.length, 2, error.message)
    return true
  })
})

test('reads a site from its site.yml, which links to its other files', async (t) => {
  const EVENT = { 'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: Describable\n', 'data/event.yml': 'launch: { title: Launch }\n' }
  const files = (type: string) => ({ 'site.yml': `title: Test\nurl: https://example.org\ntype:\n  Article: { source: page }\n  File: { source: data/asset.yml }\n  Author: { source: data/author.yml }\n  PageSeries: { source: data/page-series.yml }\n  Reference: { source: data/reference.yml }\n${type}`, ...EVENT })
  const site = (type: string) => problems(t, '', files(type))
  assert.deepEqual(await site('  Event: { model: model/event.yml, source: data/event.yml }\n'), [])
  assert.deepEqual(await site('  Event: { model: model/event.yml, sourse: data/event.yml }\n'), [
    'site.yml: type: Event: sourse is not one of model, source, template, list, stylesheet, script, object',
    "data/event.yml: site.yml doesn't link to it, as the model, source or object of a type",
  ])
  await assert.rejects(siteWith(t, files('  Event: { model: model/event.yml, source: data/events.yml }\n')), /data\/events\.yml is missing: site\.yml: type: Event links to it/)
  await assert.rejects(siteWith(t, files('  Event: { model: model/event.yml, source: events }\n')), /events is missing: site\.yml: type: Event links to it/)
  assert.deepEqual(await site('  Event: { model: model/event.yml, source: data/event.yml, template: evnt, list: calendar }\n').then((found) => found.map((problem) => problem.replace(/(which is not one of).*/, '$1'))), [
    'site.yml: type: Event: list names calendar, which is not one of',
    'site.yml: type: Event: template names evnt, which is not one of',
  ])
})

test('is based on every site, or on another', async (t) => {
  const under = await folderWith(t, {
    'site.yml': 'title: Under\nurl: https://example.org\nnamespacePrefix: under\nnamespaceUri: https://example.org/\n',
    'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: Describable\n',
    'data/event.yml': 'launch: { title: Launch }\nparty: { title: Party }\n',
    'data/collection.yml': 'event: { title: Events, memberType: Event }\n',
    'template/page.js': 'export default (page, { html }) => html`<p>Under</p>`\n',
  })
  const { site, types } = await siteWith(t, { 'site.yml': `base: ${under}\ntitle: Over\nurl: https://example.com\n`, 'data/event.yml': 'party:\nlaunch: { title: Lift-off }\n', 'page/two.md': '---\ntype: Page\ntitle: Two\n---\n' })
  assert.deepEqual([...site.title.values()], ['Over'])
  /* Its own namespace, as its address is */
  assert.equal(site.namespaceUri, 'https://example.com/')
  assert.deepEqual(types.members(site.collection('event')!).map(({ title }) => [...title.values()][0]), ['Lift-off'])
  /* Its pages too, but for one that this has at the same address */
  assert.deepEqual([site.page('/one')?.url, [...site.page('/two')!.title.values()], site.page('/help')?.url], ['/one', ['Two'], '/help'])
  const folder = await folderWith(t)
  await writeFile(path.join(folder, 'site.yml'), 'title: Test\nurl: https://example.org\n')
  await assert.rejects(readLayers(folder), /site\.yml: base is missing: .*"@rdf-link\/site"/)
  await writeFile(path.join(folder, 'site.yml'), `base: ${folder}\n`)
  await assert.rejects(readLayers(folder), /base leads back to/)
})

test('finds mistakes in tags', async (t) => {
  const tags = (text: string) => ({ 'data/tag.yml': text })
  assert.deepEqual(await problems(t, 'tag: ink', tags('ink: { title: Ink }\n')), [])
  assert.deepEqual(await problems(t, 'tag: [Ink, 2026]'), ['tag must be text, in quotes, not 2026'])
  assert.deepEqual(await problems(t, 'tag: ink', tags('ink: { description: Without a title }\n')), ['data/tag.yml: ink: title is missing'])
  /* A collection can have them all */
  assert.deepEqual(await problems(t, 'tag: Pen', { ...tags('ink: { title: Ink }\n'), 'data/collection.yml': 'tag: { title: Tags, memberType: Tag }\n', 'page/tags.md': '---\ntype: CollectionPage\ntitle: Tags\ncollection: tag\n---\n' }), [])
})

test('finds mistakes in URNs, and in the order of collections', async (t) => {
  const collection = (properties: string) => problems(t, '', { 'data/collection.yml': `some: { title: Some, memberType: Article${properties} }\n` })
  assert.deepEqual(await collection(', orderBy: [dateModified desc, title asc, url]'), [])
  assert.deepEqual(await collection(', orderBy: title down'), ['data/collection.yml: some: orderBy must be a property, and asc or desc, such as dateIssued desc, not "title down"'])
  assert.deepEqual(await collection(', orderBy: { title: desc }'), ['data/collection.yml: some: orderBy must be a property, and asc or desc, such as dateIssued desc, not {"title":"desc"}'])
  assert.match((await collection(', orderBy: titel')).join(), /^data\/collection\.yml: some: orderBy must be one of .*title.*, not "titel"\. Did you mean title\?$/)
  assert.deepEqual(await problems(t, '', { 'data/page-series.yml': 'some: { title: Some, page: /one, orderBy: title }\n' }), ['data/page-series.yml: some: orderBy is not for a series, which is in the order of its pages'])
  assert.deepEqual(await problems(t, '', { 'site.yml': 'url: https://example.org\nurn: "urn:x"\n' }), ['site.yml: urn: A URN must start with urn: and a namespace, such as urn:link:example. (urn:x)'])
  /* What was a property of a type */
  assert.match((await problems(t, '', { 'site.yml': 'url: https://example.org\ntype: { Event: { model: model/event.yml } }\n', 'model/event.yml': 'class: https://schema.org/Event\nuriSpace: "#e-"\nplural: events\norderBy: title\n' })).join(), /uriSpace is not .*plural is not .*orderBy is not /)
})
