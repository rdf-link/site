import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DataFactory, Parser, Store } from 'n3'
import { Validator } from 'shacl-engine'
import { PUBLISHED } from '../src/rdf/mod.ts'
import { render } from '../src/mod.ts'
import { siteWith } from './fixture.ts'

const FILES = {
  'site.yml': 'title: { en: Test, fr: Essai }\nurl: https://example.org\nauthor: ada\nlogo: "/a.svg"\nheaderNavigation: [link:two, link:articles]\nsearchFilter: [type, tag]\npageDefaults: { language: en, status: Draft, format: [html, md, ttl], override: { targetClass: Article, outlineMinLevel: 2 } }\n',
  'data/author.yml': 'ada: { authorName: Ada, authorBio: Wrote *programs*., authorLink: link:example }\n',
  'data/collection.yml': 'gig: { title: Gigs, memberType: Gig }\nfound: { title: Found, memberType: Gig, endpoint: example, query: query/gig.rq, parameter: { city: Leith } }\n',
  'data/page.yml': '/feed.xml: { collection: [article, examples] }\n',
  'data/endpoint.yml': 'example: { title: Example, url: https://example.com/sparql }\n',
  'query/gig.rq': 'CONSTRUCT { ?s a <https://schema.org/Event> } WHERE { ?s ?p $city }\n',
  'data/gig.yml': 'launch: { title: Launch, startDate: 2027-03-04T18:00Z, seats: 20, price: 9.5, page: /two, url: https://example.com/gig }\n',
  'data/reference.yml': 'example: { title: Example, target: https://example.com/, tag: Pen, dateCreated: 2026-01-01 }\ntwo: { target: /two, title: Deux, icon: /one.svg }\n',
  'data/page-series.yml': 'examples: { title: Examples, page: [/two, /one] }\n',
  'model/gig.yml': 'class: https://schema.org/Event\nsubClassOf: [Describable, Identifiable]\nproperty:\n  url: { path: https://schema.org/url, datatype: Url, maxCount: 1 }\n  startDate: { path: https://schema.org/startDate, datatype: Date, minCount: 1, maxCount: 1 }\n  seats: { path: https://example.com/seats, datatype: Integer }\n  price: { path: https://example.com/price, datatype: Number }\n  page: { path: https://example.com/page, class: Page }\n',
  'model/recipe.yml': 'class: https://schema.org/Recipe\nsubClassOf: Page\nproperty:\n  recipeYield: { path: https://schema.org/recipeYield, datatype: Text, minCount: 1 }\n',
  'page/cake.md': '---\ntype: Recipe\ntitle: Cake\nrecipeYield: For 8\n---\n',
  'page/gigs.md': '---\ntype: CollectionPage\ntitle: Gigs\ncollection: gig\npageSize: 5\n---\n',
  'page/some.md': '---\ntype: CollectionPage\ntitle: Some\ncollection: examples\n---\n',
  'page/one.md': `---
title: { en: One, fr: Un }
contribution: { author: ada, description: Review }
about: https://example.com/thing
dateIssued: 2026-01-01
dateModified: 2026-01-02T10:00+01:00
publishStartDate: 2026-01-01
publishEndDate: 2999-01-01
versionNumber: "1.0"
headingStyle: Numbered
breadcrumb: [/articles, /two]
image: /img/one.jpg
priorVersion: [{ versionNumber: "0.9", url: https://example.com/one }, /two]
related: [link:example, /two]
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
const RESOURCE = 'https://ns.rdf.link/resource/'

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
  for (const name of ['Article', 'CollectionPage', 'Documentation', 'RobotsPage']) data.addQuad(namedNode(PAGE + name), namedNode(SUBCLASS), namedNode(`${PAGE}Page`))
  data.addQuad(namedNode(`${PAGE}FeedPage`), namedNode(SUBCLASS), namedNode(`${PAGE}CollectionPage`))
  data.addQuads(shapes.getQuads(null, SUBCLASS, null, null))
  assert.deepEqual(await problemsOf(shapes, data), [])
  assert.deepEqual(data.getObjects('https://example.org/one.ttl', 'http://www.w3.org/ns/shacl#shapesGraph', null).map(({ value }) => value), ['https://example.org/shapes.ttl'])
})

/* The terms that say more of a thing that has them, or that they are said of */
const RDFS_ = 'http://www.w3.org/2000/01/rdf-schema#'
const TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'

/* Everything that the ontologies say of the data: what the domain and the range of each property, and the
   subclasses, make of each thing */
function withInferences(data: Store): Store {
  const { namedNode } = DataFactory
  const ontologies = new Store(['file', 'page', 'resource', 'site'].flatMap((name) => new Parser().parse(readFileSync(new URL(`../ontology/${name}.trig`, import.meta.url), 'utf8')))
    .map(({ subject, predicate, object }) => DataFactory.quad(subject, predicate, object)))
  /* With what the file ontology says of each format */
  const all = new Store([...data, ...ontologies])
  for (let size = -1; size !== all.size;) {
    size = all.size
    for (const { subject, predicate, object } of [...all]) {
      for (const domain of ontologies.getObjects(predicate, `${RDFS_}domain`, null)) all.addQuad(subject, namedNode(TYPE), domain)
      if (object.termType !== 'Literal') for (const range of ontologies.getObjects(predicate, `${RDFS_}range`, null)) all.addQuad(object, namedNode(TYPE), range)
      if (predicate.value === TYPE) for (const parent of all.getObjects(object, SUBCLASS, null)) all.addQuad(subject, predicate, parent)
    }
  }
  return all
}

test('says nothing that the ontologies make wrong', async (t) => {
  const { data, shapes } = graphsOf(render(await siteWith(t, FILES)))
  data.addQuads(shapes.getQuads(null, SUBCLASS, null, null))
  assert.deepEqual(await problemsOf(shapes, withInferences(data)), [])
  /* A page is one by what the site says of it, even without its type */
  data.removeQuads(data.getQuads('https://example.org/404', null, null, null))
  assert.ok((await problemsOf(shapes, withInferences(data))).includes('404 title MinCountConstraintComponent '))
})

test('gives a reference to a page without Turtle the title of the page', async (t) => {
  const { data, shapes } = graphsOf(render(await siteWith(t, { ...FILES, 'page/plain.md': '---\ntitle: Plain\nformat: html\n---\n', 'data/reference.yml': `${FILES['data/reference.yml']}plain: { target: /plain }\n` })))
  const valuesOf = (name: string) => data.getObjects('urn:link:example:reference:plain', RESOURCE + name, null).map(({ value }) => value)
  assert.deepEqual([valuesOf('title'), valuesOf('target')], [['Plain'], ['https://example.org/plain']])
  assert.deepEqual(await problemsOf(shapes, data), [])
})

test('has shapes that find what is wrong', async (t) => {
  const { data, shapes } = graphsOf(render(await siteWith(t, FILES)))
  const { literal, namedNode } = DataFactory
  const one = namedNode('https://example.org/one')
  const [event] = data.getSubjects('http://www.w3.org/1999/02/22-rdf-syntax-ns#type', 'https://schema.org/Event', null)
  data.addQuad(one, namedNode(`${PAGE}status`), namedNode(`${PAGE}Lost`))
  data.addQuad(one, namedNode(`${RESOURCE}title`), literal('Another', 'en'))
  data.addQuad(one, namedNode(`${RESOURCE}dateCreated`), literal('today'))
  data.addQuad(one, namedNode(`${PAGE}author`), namedNode('urn:link:example:author:nobody'))
  data.addQuad(one, namedNode(`${PAGE}outlineMaxLevel`), literal('7', namedNode('http://www.w3.org/2001/XMLSchema#integer')))
  data.removeQuads(data.getQuads(event!, 'https://schema.org/startDate', null, null))
  data.removeQuads(data.getQuads('https://example.org/cake', 'https://schema.org/recipeYield', null, null))
  const found = (await problemsOf(shapes, data)).join('\n')
  for (const expected of ['one status InConstraintComponent Lost', 'one status MaxCountConstraintComponent', 'one title UniqueLangConstraintComponent',
    'one dateCreated OrConstraintComponent today', 'one author ClassConstraintComponent urn:link:example:author:nobody', 'one outlineMaxLevel MaxInclusiveConstraintComponent 7',
    'startDate MinCountConstraintComponent', 'cake recipeYield MinCountConstraintComponent']) assert.ok(found.includes(expected), `${expected}, in:\n${found}`)
})

test('has shapes at an address that no page with Turtle can have', async (t) => {
  const page = (format: string) => ({ 'page/shapes.md': `---\ntitle: Shapes\nformat: ${format}\n---\n` })
  await assert.rejects(siteWith(t, page('[html, ttl]')), /page\/shapes\.md.*: https:\/\/example\.org\/shapes\.ttl/)
  assert.ok(render(await siteWith(t, page('html'))).has('shapes.html'))
})

test("publishes only the shapes of the site's own types, which import the others", async (t) => {
  const shapes = new Store(new Parser().parse(render(await siteWith(t, FILES)).get('shapes.ttl')!))
  const address = 'https://example.org/shapes.ttl'
  assert.deepEqual(shapes.getObjects(address, 'http://www.w3.org/2002/07/owl#imports', null).map(({ value }) => value),
    ['file', 'page', 'resource', 'site'].map((name) => `https://shape.rdf.link/${name}/0.1.0`))
  assert.deepEqual(shapes.getSubjects('http://www.w3.org/1999/02/22-rdf-syntax-ns#type', 'http://www.w3.org/ns/shacl#NodeShape', null).map(({ value }) => value), [`${address}#Gig`, `${address}#Recipe`])
})

test('says what the class of each type is a subclass of', async (t) => {
  const shapes = new Store(new Parser().parse(render(await siteWith(t, FILES)).get('shapes.ttl')!))
  const superclasses = (address: string) => shapes.getObjects(address, SUBCLASS, null).map(({ value }) => value)
  assert.deepEqual([superclasses('https://schema.org/Event'), superclasses('https://schema.org/Recipe')], [['Describable', 'Identifiable'].map((name) => RESOURCE + name), [`${PAGE}Page`]])
  await assert.rejects(siteWith(t, { ...FILES, 'model/gig.yml': 'class: https://schema.org/Event\nsubClassOf: Describabel\n' }), /subClassOf must be one of .*Did you mean Describable/)
})
