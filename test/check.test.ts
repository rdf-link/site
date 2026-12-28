import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import { FILE, PAGE as TERMS, RESOURCE, SITE as SITE_TERMS } from '@rdf-link/vocabulary'
import { CONTEXT, DEFAULTS, readFolder } from '../src/read/mod.ts'
import { loadSite, render, SiteError } from '../src/mod.ts'
import { folderWith, siteWith } from './fixture.ts'

/* The problems found with an article that has the front matter given */
async function problems(t: TestContext, frontMatter: string, files: Record<string, string> = {}): Promise<string[]> {
  try {
    render(await siteWith(t, { 'page/one.md': `---\ntype: Article\ntitle: One\n${frontMatter}\n---\n`, ...files }))
    return []
  } catch (error) {
    assert.ok(error instanceof SiteError, String(error))
    return error.message.split('\n').slice(1).map((line) => line.replace(/^- (page\/one\.md: )?/, ''))
  }
}

/* The names of the properties of a vocabulary, which start in lowercase, as its classes don't */
const propertiesIn = (terms: Record<string, string>) => Object.keys(terms).filter((name) => /^[a-z]/.test(name)).sort()

test('has a key for every property of the vocabularies', () => {
  /* The context, in full: with the terms that a site itself has for some of its keys */
  const prefixes = Object.entries(CONTEXT as Record<string, string>).filter(([name]) => name.endsWith('Ns'))
  const text = prefixes.reduce((written, [name, address]) => written.replaceAll(`${name}:`, address), JSON.stringify(CONTEXT))
  const missingIn = (terms: Record<string, string>) => propertiesIn(terms).filter((name) => !text.includes(`"${terms[name]}"`))
  /* The pages of an author are those that name them, and those that are bookmarked are known to their
     reader's browser */
  assert.deepEqual([FILE, TERMS, RESOURCE, SITE_TERMS].map(missingIn), [[], ['authorOf', 'bookmarked'], [], []])
})

test('has the formats of the vocabulary, but for its other terms', () => {
  const classes = ['File', 'Format']
  assert.deepEqual(Object.keys(DEFAULTS.data.format!).sort(), Object.keys(FILE).filter((name) => /^[A-Z]/.test(name) && !classes.includes(name)).sort())
})

test('finds files that are not there, but for those elsewhere', async (t) => {
  assert.deepEqual((await problems(t, 'image: /img/none.jpg\nscript: [/js/a.js, /js/site-nav.js, https://example.com/none.js]', {
    'asset/img/my photo.png': '',
    'config.yml': 'url: https://example.org\nimage: /img/my%20photo.png\nfavicon: /none.ico\n',
    'data/author.yml': 'ada: { authorName: Ada, authorPicture: /img }\n',
    'data/reference.yml': 'one: { target: /one, icon: /none.svg }\ntwo: { target: /two, icon: /icon/rss.svg }\n',
  })).sort(), [
    'config.yml: favicon names /none.ico, which is not on this site',
    'data/author.yml: ada: authorPicture names /img, which is not on this site',
    'data/reference.yml: one: icon names /none.svg, which is not on this site',
    'image names /img/none.jpg, which is not on this site',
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
      "- asset/lost.png: data/asset.yml doesn't say where it is published, as in /lost.png: { source: asset/lost.png }",
    ])
    return true
  })
})

test('takes the links of authors, and not what they are the author of', async (t) => {
  const authors = (properties: string) => problems(t, '', { 'data/author.yml': `ada: { authorName: Ada, authorLink: [link:example, /one, two] }\nbob: { authorName: Bob${properties} }\n` })
  assert.deepEqual(await authors(', authorLink: https://example.org/bob'), ['data/author.yml: bob: authorLink names /bob, which is not on this site'])
  assert.deepEqual(await authors(', authorOf: /one'), ['data/author.yml: bob: authorOf is not a property it can have. Did you mean author?'])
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
  const written = await readFile(new URL('../src/default/config.yml', import.meta.url), 'utf8')
  assert.deepEqual(await problems(t, '', { 'config.yml': `${written}url: https://example.org\n` }), [])
  assert.deepEqual(await problems(t, '', { 'config.yml': 'url: https://example.org\n' }), [])
  assert.deepEqual(await problems(t, '', { 'config.yml': 'title:\nurl: https://example.org\n' }), ['page/index.md: title: A page must have a title.', 'config.yml: title: A site must have a title.'])
  for (const url of ['', 'example.org', 'https://example.org/', 'https://example.org/notes']) {
    assert.deepEqual(await problems(t, '', { 'config.yml': `url: ${url}\n` }), ['config.yml: url must be the address of the site, without a path, such as https://example.org'], url)
  }
})

test('has types of page for the feed and robots.txt, which are only in data/page.yml', async (t) => {
  const robots = (properties: string) => problems(t, '', { 'data/page.yml': `/robots.txt: { ${properties} }\n` })
  assert.deepEqual(await robots('allowedUserAgent: [Googlebot, Bingbot], disallowedUserAgent: "*"'), [])
  assert.deepEqual(await robots('allowedUserAgent: [gptbot, Bingbot], disallowedUserAgent: GPTBot'), ['/robots.txt: gptbot is both an allowedUserAgent and a disallowedUserAgent'])
  assert.deepEqual(await problems(t, '', {
    'page/two.md': '---\ntype: RobotsPage\ntitle: Two\n---\n',
    'type/feed-page.yml': 'class: https://example.com/Feed\nsubClassOf: Page\n',
  }), ['type/feed-page.yml: FeedPage is already the name of a type that every site has'])
  assert.deepEqual(await problems(t, '', { 'page/two.md': '---\ntype: RobotsPage\ntitle: Two\n---\n' }), ['page/two.md: type must be one of Article, CollectionPage, Documentation, Page, not "RobotsPage"'])
})

test('takes descriptions in several languages, and icons and scripts that are files', async (t) => {
  const site = (config: string, page: string) => problems(t, page, { 'config.yml': `title: Test\nurl: https://example.org\n${config}\n` })
  assert.deepEqual(await site('description: { en: A, fr: B }\nimageDescription: { en: A }\nlogo: /a.svg\nfavicon: a.ico\ntouchIcon: https://example.com/a.png', 'description: { en: A, fr: B }\nimageDescription: A\nscript: [/js/a.js, https://example.com/b.js]'), [])
  assert.deepEqual(await site('logo: a file.svg\ndescription: { fr: 1 }', 'imageDescription: true\nscript: 3'), [
    'config.yml: logo must be an address, or a name, without spaces, not "a file.svg"',
    'config.yml: description must be text, in quotes, not 1',
    'imageDescription must be text, in quotes, not true',
    'script must be an address, or a name, without spaces, not 3',
  ])
})

test('takes one title for each language', async (t) => {
  const site = (title: string, page: string) => problems(t, '', {
    'config.yml': `title: ${title}\nurl: https://example.org\n`,
    'page/one.md': `---\ntitle: ${page}\n---\n`,
  })
  assert.deepEqual(await site('{ en: Test, fr-CA: Essai }', '{ en: One, pt-BR: Um }'), [])
  assert.deepEqual(await site('Test', '{}'), ['title: A page must have a title.'])
  assert.match((await site('[Test, Essai]', 'One')).join(), /config\.yml: title: Language/)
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
  assert.deepEqual(await problems(t, 'versionNumber: 1.0\ninFeed: "no"\noutlineMinLevel: 2.5\npageSize: 1.5\ntag: [Ink, 2026]\ncontribution: { author: ada, titel: A }'), [
    'versionNumber must be text, in quotes, not 1',
    'inFeed must be true or false, not "no"',
    'outlineMinLevel must be a whole number, not 2.5',
    'pageSize must be a whole number, from 1, not 1.5',
    'tag must be text, in quotes, not 2026',
    'contribution: titel is not a property it can have. Did you mean title?',
  ])
  assert.deepEqual((await problems(t, 'status: draft\noutlineMinLevel: 7\ncontribution: { description: Review }')).map((problem) => problem.replace(/:.*/, '')).filter((name, index, all) => all.indexOf(name) === index).sort(), ['contribution', 'outlineMinLevel', 'status'])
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
    'author names /authors#bob, which is not on this site',
    'breadcrumb names /missing, which is not on this site',
    'related names /nowhere, which is not on this site',
    'related names link:none, which is not on this site',
  ])
})

test('checks the other files, and lists the problems of all', async (t) => {
  assert.deepEqual(await problems(t, 'titel: One', {
    'config.yml': 'title: Test site\nurl: https://example.org\nnamespaceUri: https://example.com/\npageDefaults: { override: [{ targetClass: Artcle }] }\n',
    'data/author.yml': 'ada:\n  authorNam: Ada\n',
    'data/collection.yml': 'article:\n  title: Articles\n  colour: red\n  memberType: Articles\n',
    'data/reference.yml': 'other:\n  title: Other\nseries:\n  icn: /series.svg\n',
    'data/page.yml': '/robots.txt: { disalowedUserAgent: GPTBot }\n/two/: { title: Two }\n',
    'data/page-series.yml': 'My series:\n  title: Mine\n',
  }).then((found) => found.map((problem) => problem.replace(/(memberType must be one of).*/, '$1'))), [
    'config.yml: namespaceUri must be https://example.org/, which is where its pages are',
    'config.yml: pageDefaults: override: targetClass must be one of Article, CollectionPage, Documentation, FeedPage, RobotsPage, not "Artcle". Did you mean Article?',
    'titel is not a property it can have. Did you mean title?',
    'data/author.yml: ada: authorNam is not a property it can have. Did you mean authorName?',
    'data/collection.yml: article: colour is not a property it can have',
    'data/collection.yml: article: memberType must be one of',
    'data/page.yml: /robots.txt: disalowedUserAgent is not a property it can have. Did you mean disallowedUserAgent?',
    'data/page-series.yml: My series: must be a name without spaces',
    'data/reference.yml: other: target is missing',
    'data/reference.yml: series: icn is not a property it can have. Did you mean icon?',
    'data/page.yml: /two/: url must be an address on this site, such as /articles, not "/two/"',
  ])
})

test("finds mistakes in collections, and in the site's own data", async (t) => {
  assert.deepEqual(await problems(t, '', {
    'data/collection.yml': 'event: { title: Events, memberType: https://schema.org/Event }\nplace: { title: Places, memberType: https://schema.org/Place }\n',
    'data/event.yml': 'launch: { titel: Launch }\n',
    'data/page-series.yml': 'event: { title: Events, page: /two }\n',
  }), [
    'data/collection.yml: place: its members are missing, in data/place.yml',
    'data/page-series.yml: event: is already the name of a collection',
    'data/event.yml: launch: titel is not a property it can have. Did you mean title?',
  ])
  assert.deepEqual(await problems(t, '', { 'data/person.yml': 'ada: { title: Ada }\n' }), ['data/person.yml: data/collection.yml has no collection person, for it to have the members of'])
  await assert.rejects(siteWith(t, { 'data/event.yml': 'launch: Launch\n' }), /data\/event\.yml: launch must have properties, by name/)
})

test("finds mistakes in the site's own types, their entries and templates", async (t) => {
  const collection = { 'data/collection.yml': 'event: { title: Events, memberType: Event }\n', 'data/event.yml': 'launch: { title: Launch }\n' }
  assert.deepEqual(await problems(t, '', {
    ...collection,
    'type/article.yml': 'class: https://schema.org/Article\n',
    'type/event.yml': 'class: Event\nproperty:\n  title: { path: https://schema.org/name, datatype: Text }\n  start-date: { path: https://schema.org/startDate, datatype: Date }\n  seats: { datatype: Whole }\n  venue: { path: https://example.com/venue }\n  talk: { path: https://example.com/talk, datatype: Text, class: Page }\n',
    'type/my_place.yml': 'class: https://schema.org/Place\n',
  }), [
    'type/article.yml: Article is already the name of a type that every site has',
    'type/article.yml: its name is that of a template that every site has: article',
    'type/event.yml: class must be a full address, such as https://schema.org/Event',
    'type/event.yml: property: title: every one has this property already',
    'type/event.yml: property: start-date: must be a name of letters and digits, starting with a lowercase letter',
    'type/event.yml: property: seats: path must be a full address, such as https://schema.org/startDate',
    'type/event.yml: property: seats: datatype must be one of Boolean, Date, File, Integer, Markdown, Number, Text, Url, not Whole',
    'type/event.yml: property: venue: needs a datatype or a class, and only one of them',
    'type/event.yml: property: talk: needs a datatype or a class, and only one of them',
    'type/my_place.yml: its name must have only lowercase letters, digits and hyphens, such as music-event.yml',
  ])
  await assert.rejects(siteWith(t, { 'template/party.js': 'export const party = 1\n' }), /template\/party\.js must export a function by default/)
  assert.deepEqual(await problems(t, '', {
    ...collection,
    'type/event.yml': 'class: https://schema.org/Event\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date, minCount: 1, maxCount: 1 }\n  page: { path: https://example.com/page, class: Page }\n  seats: { path: https://example.com/seats, datatype: Number, maxCount: 1 }\n',
    'data/event.yml': 'launch: { title: Launch, seats: many }\nparty: { title: Party, startDate: March, place: London }\n',
  }), [
    'data/event.yml: launch: seats must be a number, not "many"',
    'data/event.yml: party: place is not a property it can have. Did you mean page?',
    'data/event.yml: party: startDate must be a date, such as 2026-12-21 or 2026-12-21T16:30:00Z, not "March"',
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
  for (const entry of ['', ', speaker: Ada', ', speaker: [A, B, C, D]']) assert.match((await event(counts, entry)).join(), /^data\/event\.yml: launch: speaker: [^:]*$/)
  assert.deepEqual(await event(', maxCount: 1', ', speaker: [Ada]'), [])
  assert.deepEqual(await event(', minCount: 3, maxCount: 2', ''), ['type/event.yml: property: speaker: minCount, 3, is more than maxCount, 2'])
  assert.deepEqual(await event(', minCount: true, maxCount: 0', ''), [
    'type/event.yml: property: speaker: minCount must be a whole number, from 0',
    'type/event.yml: property: speaker: maxCount must be a whole number, from 1',
    'type/event.yml: property: speaker: minCount, true, is more than maxCount, 0',
  ])
})

test("finds mistakes in pages of the site's own types, and in their types", async (t) => {
  assert.deepEqual(await problems(t, '', {
    'type/documentation.yml': 'class: https://example.com/Documentation\nsubClassOf: Page\n',
    'type/event.yml': 'class: https://schema.org/Event\nsubClassOf: Article\n',
    'type/list.yml': 'class: https://schema.org/ItemList\n',
    'type/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  tag: { path: https://example.com/tag, datatype: Text }\n  time: { path: https://example.com/time, title: Time, datatype: Text }\n',
  }), [
    'type/documentation.yml: Documentation is already the name of a type that every site has',
    'type/event.yml: subClassOf can only be Page',
    'type/list.yml: its name is that of a template that every site has: list',
    'type/recipe.yml: property: tag: every one has this property already',
    'type/recipe.yml: property: time: title is not a property it can have',
  ])
  assert.deepEqual(await problems(t, 'servings: 2', {
    'type/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  servings: { path: https://example.com/servings, datatype: Number, minCount: 1, maxCount: 1 }\n',
    'page/party.md': '---\ntype: Event\ntitle: Party\n---\n',
    'page/tart.md': '---\ntype: Recipe\ntitle: Tart\nservings: many\nauthor: ada\n---\n',
  }), [
    'servings is not a property it can have',
    'page/party.md: type must be one of Article, CollectionPage, Documentation, Page, Recipe, not "Event"',
    'page/tart.md: servings must be a number, not "many"',
  ])
  assert.match((await problems(t, '', {
    'type/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  servings: { path: https://example.com/servings, datatype: Number, minCount: 1, maxCount: 1 }\n',
    'page/cake.md': '---\ntype: Recipe\ntitle: Cake\n---\n',
  })).join(), /^page\/cake\.md: servings: [^:]*$/)
})

test('finds collections and templates that are not there', async (t) => {
  assert.deepEqual((await problems(t, '', {
    'page/a.md': '---\ntype: CollectionPage\ntitle: A\n---\n',
    'page/b.md': '---\ntype: CollectionPage\ntitle: B\ncollection: events\n---\n',
  })).sort(), [
    'page/a.md: A collection page must show a single collection, or series, unless it is a feed.',
    'page/b.md: collection names /#collection-events, which is not on this site',
  ])
  assert.deepEqual(await problems(t, 'template: hero'), [
    'template names hero, which is not one of article, bookmarks, collection, favicon, feed, html, list, md, page, robots, shapes, sitemap, ttl',
  ])
  assert.deepEqual(await problems(t, '', {
    'page/two.md': '---\ntype: Article\ntitle: Two\n---\n\n{{ list authors }}\n\n{{ list article limt=5 }}\n\n{{ list article limit=0 }}\n\n{{ lst article }}\n\n`{{ list code }}`\n',
  }), [
    'page/two.md: lists authors, which is not a collection, or a series, of this site',
    'page/two.md: lists article with limt, but only limit can follow its name',
    'page/two.md: lists article with limit=0, which must be a whole number, from 1',
    'page/two.md: names the template lst, which is not one of article, bookmarks, collection, favicon, feed, html, list, md, page, robots, shapes, sitemap, ttl. Did you mean list?',
  ])
})

test('says which file has a YAML mistake', async (t) => {
  await assert.rejects(siteWith(t, { 'data/author.yml': 'ada: [' }), (error) => error instanceof SiteError && error.message.startsWith('data/author.yml: '))
})

test('takes page defaults, with overrides that say which pages they are for, and agree', async (t) => {
  const defaults = (properties: string) => problems(t, '', { 'config.yml': `url: https://example.org\npageDefaults: { ${properties} }\n` })
  assert.deepEqual(await defaults('language: en, status:, override: [{ targetClass: [Article, Documentation], inFeed: true }, { targetClass: Article, status: Stable }, { targetNode: /one, inFeed: false }]'), [])
  assert.deepEqual(await defaults('override: { inFeed: true }'), ['config.yml: pageDefaults: override: targetClass is missing, or targetNode'])
  assert.deepEqual(await defaults('override: { targetClass: Page, inFeed: true }'), ['config.yml: pageDefaults: override: targetClass must be one of Article, CollectionPage, Documentation, FeedPage, RobotsPage, not "Page"'])
  assert.deepEqual(await defaults('override: { targetNode: /none, inFeed: true }'), ['config.yml: pageDefaults: override: targetNode names /none, which is not a page on this site'])
  assert.deepEqual(await defaults('override: [{ targetClass: Article, inFeed: true }, { targetClass: [Article, Documentation], inFeed: false }]'), ['config.yml: pageDefaults: override sets inFeed for Article more than once'])
  assert.deepEqual(await defaults('targetClass: Article'), ['config.yml: pageDefaults: targetClass is not a property it can have'])
})

test('needs a config.yml', async (t) => {
  await assert.rejects(readFolder(t.name), /config\.yml is missing/)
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
