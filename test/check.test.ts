import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test, type TestContext } from 'node:test'
import { AUTHOR, EXTERNAL_PAGE, INTERNAL_PAGE, PAGE, SERIES, SITE } from '../src/content/check.ts'
import { SiteError } from '../src/mod.ts'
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
     whether it is bookmarked is known to its reader's browser, and a site's pages are in files rather than config.md */
  assert.deepEqual([...new Set(Object.keys({ ...PAGE, ...AUTHOR, ...EXTERNAL_PAGE, ...INTERNAL_PAGE, ...SERIES })), 'bookmarked', 'series'].filter((key) => key !== 'type').sort(), (await terms('page')).sort())
  assert.deepEqual([...Object.keys(SITE), 'page', 'pageType'].sort(), (await terms('site')).sort())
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
    'related names nowhere, which is not the address of a page on this site, or in data/page-internal.yml, nor a key in data/page-external.yml',
  ])
})

test('checks the other files, and lists the problems of all', async (t) => {
  assert.deepEqual(await problems(t, 'titel: One', {
    'config.md': '---\ntitle: Test site\nurl: https://example.org/\nauthor: bob\ndisalowedUserAgent: GPTBot\ndefaults: [{ pageType: Artcle }]\nnotFoundPage: { url: /lost }\nfeed: { url: /feed, memberType: Author }\nrobots: { url: /crawlers.txt }\n---\n',
    'data/author.yml': 'ada:\n  authorBio: A name is needed.\n',
    'data/page-collection.yml': 'article:\n  title: Articles\n  url: articles\n  memberType: Articles\n',
    'data/page-external.yml': '- a list\n',
    'data/page-internal.yml': 'feed:\n  title: Feed\n  url: feed.xml\none:\n  title: One\n  url: /one\nmap:\n  url: /sitemap.xml\n',
    'data/page-series.yml': 'My series:\n',
  }), [
    'config.md: url must be a full address without a / at its end, such as https://example.org, not "https://example.org/"',
    'config.md: author names bob, which is not an author in data/author.yml',
    'config.md: disalowedUserAgent is not a property it can have. Did you mean disallowedUserAgent?',
    'config.md: defaults: pageType must be one of Article, Collection, Documentation, Page, not "Artcle"',
    'config.md: notFoundPage: url must be /404, not "/lost"',
    'config.md: feed: url must be the address of a file on this site, such as /feed.xml, not "/feed"',
    'config.md: feed: memberType must be one of Article, Collection, Documentation, Page, not "Author"',
    'config.md: robots: url must be /robots.txt, not "/crawlers.txt"',
    'data/author.yml: ada: authorName is missing',
    'data/page-collection.yml: article: url must be an address on this site, such as /articles, not "articles"',
    'data/page-collection.yml: article: memberType must be one of Article, Author, PageSeries, not "Articles"',
    'data/page-external.yml: must have entries by name, not be ["a list"]',
    'data/page-internal.yml: feed: url must be an address on this site, such as /feed.xml, or a place in the page, such as #body, not "feed.xml"',
    'data/page-internal.yml: one: title must be left out, as /one is a page with its own',
    'data/page-internal.yml: map: title is missing',
    'data/page-series.yml: My series must be a name of lowercase letters, digits and hyphens',
    'data/page-series.yml: My series: must have properties, not be null',
    'titel is not a property it can have. Did you mean title?',
  ])
})

test('says which file has a YAML mistake', async (t) => {
  await assert.rejects(siteWith(t, { 'data/author.yml': 'ada: [' }), (error) => error instanceof SiteError && error.message.startsWith('data/author.yml: '))
})
