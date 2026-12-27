import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DataFactory, Parser, Store } from 'n3'
import { Validator } from 'shacl-engine'
import { render } from '../src/mod.ts'
import { PUBLISHED } from '../src/rdf/mod.ts'
import { siteWith } from './fixture.ts'

const FILES = {
  'config.yml': 'title: { en: Test, fr: Essai }\nurl: https://example.org\nauthor: ada\nlogo: "/a.svg#root"\nheaderNavigation: [/two, /articles]\nsearchFilter: [type, tag]\nfeed: { collection: [article, examples] }\npageDefaults: { language: en, status: Draft, format: [html, md, ttl], override: { targetClass: Article, outlineMinLevel: 2 } }\n',
  'data/author.yml': 'ada: { authorName: Ada, authorBio: Wrote *programs*., authorLink: example }\n',
  'data/collection.yml': 'gig: { title: Gigs, memberType: Gig }\n',
  'data/gig.yml': 'launch: { title: Launch, startDate: 2027-03-04T18:00Z, seats: 20, price: 9.5, page: /two, url: https://example.com/gig }\n',
  'data/link.yml': 'example: { title: Example, url: https://example.com/, tag: Pen, dateReferenced: 2026-01-01 }\ntwo: { url: /two, title: Deux, icon: /one.svg }\n',
  'data/page-series.yml': 'examples: { title: Examples, page: [/two, /one] }\n',
  'type/gig.yml': 'class: https://schema.org/Event\nproperty:\n  startDate: { path: https://schema.org/startDate, datatype: Date, minCount: 1, maxCount: 1 }\n  seats: { path: https://example.com/seats, datatype: Integer }\n  price: { path: https://example.com/price, datatype: Number }\n  page: { path: https://example.com/page, class: Page }\n',
  'type/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  recipeYield: { path: https://schema.org/recipeYield, datatype: Text, minCount: 1 }\n',
  'page/cake.md': '---\ntype: Recipe\ntitle: Cake\nrecipeYield: For 8\n---\n',
  'page/gigs.md': '---\ntype: CollectionPage\ntitle: Gigs\ncollection: gig\npageSize: 5\n---\n',
  'page/some.md': '---\ntype: CollectionPage\ntitle: Some\ncollection: examples\n---\n',
  'page/one.md': `---
title: { en: One, fr: Un }
contribution: { author: ada, description: Review }
about: https://example.com/thing
dateIssued: 2026-01-01
dateModified: 2026-01-02T10:00+01:00
headingStyle: Numbered
parent: [/articles, /two]
image: /img/one.jpg
priorVersion: [{ version: "0.9", url: https://example.com/one }, /two]
related: [example, /two]
tag: [Pen, Ink]
translation: { language: fr, url: https://example.com/fr }
---
`,
}

/* All the Turtle of a site but its shapes, together, and the shapes, with those that they import */
function graphsOf(files: Map<string, string>) {
  const data = new Store()
  for (const [name, text] of files) if (name.endsWith('.ttl') && name !== 'shapes.ttl') data.addQuads(new Parser({ blankNodePrefix: `_:${name.replace(/\W/g, '')}` }).parse(text))
  return { data, shapes: new Store([...new Parser().parse(files.get('shapes.ttl')!), ...PUBLISHED]) }
}

/* What it makes its report with */
const factory = { ...DataFactory, dataset: () => new Store() }

const PAGE = 'https://ns.rdf.link/page/'

const SUBCLASS = 'http://www.w3.org/2000/01/rdf-schema#subClassOf'

const lastPart = (address = '') => address.replace(/^.*[#/](?=.)/, '')

const problemsOf = async (shapes: Store, data: Store) => (await new Validator(shapes, { factory }).validate({ dataset: data })).results
  .map(({ focusNode, path, constraintComponent, value }) =>
    [focusNode.term, path?.at(-1)?.predicates[0], constraintComponent, value?.term].map((term) => lastPart(term?.value)).join(' '))

test('publishes shapes that all the Turtle of a site conforms to', async (t) => {
  const { data, shapes } = graphsOf(render(await siteWith(t, FILES)))
  assert.deepEqual(await problemsOf(shapes, data), [])
  /* With the subclasses too, which make the feed a page */
  const { namedNode } = DataFactory
  for (const name of ['Article', 'CollectionPage', 'Documentation', 'Link', 'RobotsPage']) data.addQuad(namedNode(PAGE + name), namedNode(SUBCLASS), namedNode(`${PAGE}Page`))
  data.addQuad(namedNode(`${PAGE}FeedPage`), namedNode(SUBCLASS), namedNode(`${PAGE}CollectionPage`))
  data.addQuads(shapes.getQuads(null, SUBCLASS, null, null))
  assert.deepEqual(await problemsOf(shapes, data), [])
  assert.deepEqual(data.getObjects('https://example.org/one.ttl', 'http://www.w3.org/ns/shacl#shapesGraph', null).map(({ value }) => value), ['https://example.org/shapes.ttl'])
})

test('gives a link to a page without Turtle the title of the page', async (t) => {
  const { data, shapes } = graphsOf(render(await siteWith(t, { ...FILES, 'page/plain.md': '---\ntitle: Plain\nformat: html\n---\n', 'data/link.yml': `${FILES['data/link.yml']}plain: { url: /plain }\n` })))
  const valuesOf = (name: string) => data.getObjects('https://example.org/#link-plain', PAGE + name, null).map(({ value }) => value)
  assert.deepEqual([valuesOf('title'), valuesOf('url')], [['Plain'], ['/plain']])
  assert.deepEqual(await problemsOf(shapes, data), [])
})

test('has shapes that find what is wrong', async (t) => {
  const { data, shapes } = graphsOf(render(await siteWith(t, FILES)))
  const { literal, namedNode } = DataFactory
  const one = namedNode('https://example.org/one')
  const [event] = data.getSubjects('http://www.w3.org/1999/02/22-rdf-syntax-ns#type', 'https://schema.org/Event', null)
  data.addQuad(one, namedNode(`${PAGE}status`), namedNode(`${PAGE}Lost`))
  data.addQuad(one, namedNode(`${PAGE}title`), literal('Another', 'en'))
  data.addQuad(one, namedNode(`${PAGE}dateCreated`), literal('today'))
  data.addQuad(one, namedNode(`${PAGE}author`), namedNode('https://example.org/authors#nobody'))
  data.addQuad(one, namedNode(`${PAGE}outlineMaxLevel`), literal('7', namedNode('http://www.w3.org/2001/XMLSchema#integer')))
  data.removeQuads(data.getQuads(event!, 'https://schema.org/startDate', null, null))
  data.removeQuads(data.getQuads('https://example.org/cake', 'https://schema.org/recipeYield', null, null))
  const found = (await problemsOf(shapes, data)).join('\n')
  for (const expected of ['one status InConstraintComponent Lost', 'one status MaxCountConstraintComponent', 'one title UniqueLangConstraintComponent',
    'one dateCreated OrConstraintComponent today', 'one author ClassConstraintComponent nobody', 'one outlineMaxLevel MaxInclusiveConstraintComponent 7',
    'startDate MinCountConstraintComponent', 'cake recipeYield MinCountConstraintComponent']) assert.ok(found.includes(expected), `${expected}, in:\n${found}`)
})

test('has shapes only with Turtle, at an address that no page with Turtle can have', async (t) => {
  assert.ok(!render(await siteWith(t)).has('shapes.ttl'))
  const page = (format: string) => ({ 'page/shapes.md': `---\ntitle: Shapes\nformat: ${format}\n---\n` })
  await assert.rejects(siteWith(t, page('[html, ttl]')), /Shapes can't have the address \/shapes with Turtle/)
  assert.ok(render(await siteWith(t, page('html'))).has('shapes.html'))
})

test("publishes only the shapes of the site's own types, which import the others", async (t) => {
  const shapes = new Store(new Parser().parse(render(await siteWith(t, FILES)).get('shapes.ttl')!))
  const address = 'https://example.org/shapes.ttl'
  assert.deepEqual(shapes.getObjects(address, 'http://www.w3.org/2002/07/owl#imports', null).map(({ value }) => value),
    ['file', 'page', 'site'].map((name) => `https://shape.rdf.link/${name}/0.1.0`))
  assert.deepEqual(shapes.getSubjects('http://www.w3.org/1999/02/22-rdf-syntax-ns#type', 'http://www.w3.org/ns/shacl#NodeShape', null).map(({ value }) => value), [`${address}#Gig`, `${address}#Recipe`])
})
