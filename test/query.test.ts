/* Collections whose members come from a SPARQL query, which browsers run */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { build } from '../src/mod.ts'
import { render } from '../src/build/render.ts'
import { isConstruct, parametersIn, withParameters } from '../src/utils/sparql.ts'
import { resultItems } from '../src/view/results.ts'
import { folderWith, siteWith } from './fixture.ts'

test('puts parameters in a query as values, and nowhere else', () => {
  const query = `PREFIX ex: <https://e.org/$a#x> # $a\nCONSTRUCT { ?s ex:p $a } WHERE { ?s ex:p $a, "$a", '$a', """ "$a" """ ; ex:q $ab, $b FILTER($n < 5 && $yes) }`
  assert.deepEqual(parametersIn(query), ['a', 'ab', 'b', 'n', 'yes'])
  assert.equal(
    withParameters(query, { a: 'x" } ; DROP ALL #\\\n$b', b: 1.5, n: -2, yes: true }),
    query.replace('ex:p $a }', 'ex:p "x\\" } ; DROP ALL #\\\\\\n$b" }').replace('ex:p $a,', 'ex:p "x\\" } ; DROP ALL #\\\\\\n$b",')
      .replace('$b FILTER($n', '"1.5"^^<http://www.w3.org/2001/XMLSchema#double> FILTER("-2"^^<http://www.w3.org/2001/XMLSchema#integer>').replace('$yes', '"true"^^<http://www.w3.org/2001/XMLSchema#boolean>'),
  )
  assert.equal(withParameters('$toString $a', { a: 1 }).startsWith('$toString '), true)
  assert.ok(isConstruct(query))
  assert.ok(!isConstruct('# CONSTRUCT\nSELECT ("CONSTRUCT" AS ?a) {}'))
})

const FILES = {
  'model/event.yml': 'class: https://schema.org/Event\nsubClassOf: Describable\nproperty:\n  startDate: { datatype: Date, maxCount: 1 }\n  venue: { class: Venue, maxCount: 1 }\n  note: { datatype: Markdown, maxCount: 1 }\n',
  'model/venue.yml': 'class: https://schema.org/Place\nsubClassOf: Describable\n',
  'object/event.ts': 'export default (Event) => class extends Event { get shout() { return `${this.venue?.value}!` } }\n',
  'template/event.ts': 'export default ({ title, shout, note }, { html, raw, renderMarkdown, text }) => html`<b>${text(title)}</b> ${shout} ${note && raw(renderMarkdown(note))}`\n',
  'data/endpoint.yml': 'example: { url: https://example.com/sparql }\n',
  'data/collection.yml': 'gigs:\n  title: Gigs\n  memberType: Event\n  orderBy: startDate desc\n  endpoint: example\n  query: query/gig.rq\n  parameter: { city: Leith, near: 5, date: }\n',
  'query/gig.rq': 'CONSTRUCT { ?s a <https://schema.org/Event> } WHERE { ?s ?p $date, $near, $city }\n',
  'page/gigs.md': '---\ntype: CollectionPage\ntitle: Gigs\nurl: /gigs\ncollection: gigs\npageSize: 10\n---\n\nHello.\n',
  'page/some.md': '---\ntype: Page\ntitle: Some\n---\n\n{{ list gigs limit=2 city=Edinburgh near=1.5 }}\n',
}

test('has the query of a collection in its page, for browsers to run, and in its RDF', async (t) => {
  const site = await siteWith(t, { ...FILES, 'page/other.md': '---\ntype: Page\ntitle: Other\n---\n\n{{ list gigs limit=2 }}\n', 'site.yml': `title: Test\nurl: https://example.org\npageDefaults: { format: [html, md, ttl] }\n` })
  const files = render(site)
  const page = files.get('gigs.html')!
  assert.match(page, /<p>Hello\.<\/p>\s*<query-list data-pagefind-ignore endpoint="https:\/\/example\.com\/sparql" query="CONSTRUCT [^"]*\$city }\n" parameter="{&quot;date&quot;:null,&quot;near&quot;:5,&quot;city&quot;:&quot;Leith&quot;}" type="Event" order-by="\[{&quot;orderProperty&quot;:&quot;https:\/\/schema\.org\/startDate&quot;,&quot;isDescending&quot;:true}\]" page-size="10">/)
  assert.match(page, /<noscript><p>This list needs JavaScript\.<\/p><\/noscript>/)
  assert.match(page, /<script src="\/js\/query-list\.js" type="module"><\/script>/)
  assert.match(files.get('some.html')!, /parameter="{&quot;date&quot;:null,&quot;near&quot;:1\.5,&quot;city&quot;:&quot;Edinburgh&quot;}" type="Event" order-by="\[{&quot;orderProperty&quot;:&quot;https:\/\/schema\.org\/startDate&quot;,&quot;isDescending&quot;:true}\]" limit="2">/)
  assert.doesNotMatch(files.get('some.html')!, /class="all"/)
  assert.match(files.get('other.html')!, /<p class="all" hidden><a href="\/gigs">See all in Gigs<\/a><\/p>/)
  assert.match(files.get('gigs.ttl')!, /Gigs/)
  const turtle = [...files].filter(([name]) => name.endsWith('.ttl')).map(([, content]) => content).join('\n')
  assert.match(turtle, /page:endpoint <https:\/\/example\.com\/sparql>/)
  assert.match(turtle, /<https:\/\/example\.com\/sparql> a resource:Endpoint;\s+resource:identifier "example";\s+resource:url "https:\/\/example\.com\/sparql"\^\^xsd:anyURI/)
  assert.match(turtle, /page:query "CONSTRUCT \{/)
  assert.match(turtle, /page:parameter "\{\\"city\\":\\"Leith\\",\\"date\\":null,\\"near\\":5\}"\^\^<http:\/\/www\.w3\.org\/1999\/02\/22-rdf-syntax-ns#JSON>/)
})

test('only publishes the script of queries when there is one', async (t) => {
  const has = async (files = {}) => [...(await siteWith(t, files)).site.assets].some(({ url }) => url === '/js/query-list.js')
  assert.deepEqual([await has(), await has(FILES)], [false, true])
})

test('bundles the types and templates of the results for browsers', async (t) => {
  const output = await mkdtemp(path.join(tmpdir(), 'site-'))
  t.after(() => rm(output, { recursive: true }))
  await build({ source: await folderWith(t, FILES), output })
  const script = await readFile(path.join(output, 'js/query-list.js'), 'utf8')
  assert.match(script, /query-list/)
  assert.match(script, /schema\.org\/Place/)
  assert.doesNotMatch(script, /from"node:|require\("/)
  assert.ok(script.includes('<b>'), 'the template of the site')
})

const TURTLE = `@prefix s: <https://schema.org/> . @prefix r: <https://ns.rdf.link/resource/> . @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
<a> a s:Event ; r:title "Early"@en, "Tôt"@fr ; s:startDate "2026-01-01"^^xsd:date ; s:venue <v> ; s:note "<img src=x onerror=alert(1)> *b* [x](javascript:alert(1))" .
[] a s:Event ; r:title "Late & <i>" ; s:startDate "2026-02-01T10:00:00Z"^^xsd:dateTime .
<v> a s:Place ; r:title "Hall" .`

test('shows results as objects of their type, in order, without trusting their markup', async (t) => {
  const page = { path: '/gigs', language: 'fr-FR' }
  const { templates, types } = await siteWith(t, FILES)
  const own = resultItems({ url: 'https://example.org', sources: types.sources, templates }, { from: 'https://example.com/sparql', page, turtle: TURTLE, type: 'Event', orderBy: [{ orderProperty: 'https://schema.org/startDate', isDescending: true }] }).map(String)
  assert.deepEqual(own.map((item) => /<b>(.*?)<\/b>/.exec(item)?.[1]), ['Late &amp; &lt;i&gt;', 'Tôt'])
  assert.match(own[1]!, /https:\/\/example\.com\/v!/)
  assert.match(own[1]!, /&lt;img src=x/)
  assert.match(own[1]!, /<em>b<\/em>/)
  assert.doesNotMatch(own[1]!, /<img|href="javascript/)

  /* Without a template of its own, like any other entry */
  const { 'template/event.ts': _template, 'object/event.ts': _object, ...others } = FILES
  const plain = await siteWith(t, others)
  const [, item] = resultItems({ url: 'https://example.org', sources: plain.types.sources, templates: {} }, { from: 'https://example.com/sparql', page, turtle: TURTLE, type: 'Event', orderBy: [{ orderProperty: 'https://schema.org/startDate', isDescending: true }] }).map(String)
  assert.match(item!, /^<li>Tôt<dl><dt>Start date<\/dt><dd><time datetime="2026-01-01">1 January 2026<\/time><\/dd><dt>Venue<\/dt><dd>Hall<\/dd>/)
})

test('finds mistakes in the query of a collection', async (t) => {
  const problems = async (files: Record<string, string>) => siteWith(t, { ...FILES, ...files }).then(() => [], (error) => error.message.split('\n').slice(1))
  assert.deepEqual(await problems({
    'data/endpoint.yml': 'example: { url: /sparql }\nnowhere: { title: Nowhere }\n',
    'data/collection.yml': 'gigs: { title: Gigs, memberType: Event, endpoint: example, query: query/gig.rq, parameter: { town: Leith, city: [a] } }\nlost: { title: Lost, memberType: Event, endpoint: exampel, query: query/gigs.rq }\nhalf: { title: Half, memberType: Event, query: query/select.rq }\n',
    'query/select.rq': 'SELECT * {}', 'query/unused.rq': '',
  }), [
    '- data/endpoint.yml: example: url must be a full address, such as https://example.org/sparql',
    '- data/endpoint.yml: nowhere: url is missing',
    "- data/collection.yml: gigs: parameter: query/gig.rq doesn't have $town",
    '- data/collection.yml: gigs: parameter: city must be text, a number, true or false, or empty for the reader to give',
    '- data/collection.yml: lost: endpoint names exampel, which is not an endpoint of this site. Did you mean example?',
    '- data/collection.yml: lost: query names query/gigs.rq, which is not there. Did you mean query/gig.rq?',
    '- data/collection.yml: half: endpoint is missing, for its members to come from a query',
    '- data/collection.yml: half: query/select.rq must be a CONSTRUCT query, for its results to be RDF',
    '- query/unused.rq: no collection has it as its query',
  ])
  await assert.rejects(async () => render(await siteWith(t, { ...FILES, 'page/some.md': '---\ntitle: Some\n---\n\n{{ list gigs town=Leith }}\n' })), /lists gigs with town, but only limit, city, date, near can follow its name/)
})

test('takes a query only where members can come from one', async (t) => {
  const problems = async (files: Record<string, string>) => siteWith(t, { ...FILES, ...files }).then(() => [], (error) => error.message.split('\n').slice(1))
  assert.deepEqual(await problems({ 'data/page-series.yml': 'some: { title: Some, page: /some, endpoint: example, query: query/gig.rq }\n' }),
    ['- data/page-series.yml: some: endpoint is not for a series, whose members are its pages', '- data/page-series.yml: some: query is not for a series, whose members are its pages'])
  /* A type without a source only has members in the results of a query */
  const [problem, ...others] = await problems({ 'data/collection.yml': `${FILES['data/collection.yml']}plain: { title: Plain, memberType: Event }\n` })
  assert.match(problem ?? '', /^- data\/collection\.yml: plain: memberType must be one of /)
  assert.deepEqual(others, [])
  assert.deepEqual(await problems({ 'data/collection.yml': `${FILES['data/collection.yml']}half: { title: Half, memberType: Page, endpoint: example }\n` }),
    ['- data/collection.yml: half: query is missing, for its members to come from a query'])
})
