import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { RDF } from '@rdf-link/vocabulary'
import type { Term } from '@rdfjs/types'
import { DataFactory, Parser, Store } from 'n3'
import { Validator } from 'shacl-engine'

const factory = { ...DataFactory, dataset: () => new Store() }
const SH = 'http://www.w3.org/ns/shacl#'
const MANIFEST = 'https://ns.rdf.link/validation/'

/* Each graph of the shapes folder: the shapes, the examples, and the tests that say how they go together. The ontologies
   too, as that of files describes formats */
const files = globSync('{ontology,shapes}/**/*.trig', { cwd: new URL('..', import.meta.url) })
const all = new Store(files.flatMap((file) => new Parser({ blankNodePrefix: `_:${file.replace(/\W/g, '')}` }).parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'))))
const graph = (name: Term) => new Store(all.getQuads(null, null, null, name as any).map(({ subject, predicate, object }) => DataFactory.quad(subject, predicate, object)))

const tested = new Set<string>()
for (const { object: entries } of all.getQuads(null, `${MANIFEST}entries`, null, null)) {
  const [first, rest] = [RDF.first, RDF.rest]
  for (let node: Term | undefined = entries; node && node.value !== RDF.nil; node = all.getObjects(node as any, rest, null)[0]) {
    const entry = all.getObjects(node as any, first, null)[0]!
    const valueOf = (subject: Term, path: string) => all.getObjects(subject as any, path, null)[0]
    const [validation, expected] = [valueOf(entry, `${MANIFEST}validation`)!, valueOf(entry, `${MANIFEST}result`)!]
    const [data, shapes] = [valueOf(validation, `${MANIFEST}dataGraph`)!, valueOf(validation, `${MANIFEST}shapesGraph`)!]
    tested.add(data.value)

    test(valueOf(entry, 'http://www.w3.org/2000/01/rdf-schema#label')!.value, async () => {
      assert.ok(graph(data).size > 0 && graph(shapes).size > 0, 'both graphs are there')
      const report = await new Validator(graph(shapes), { factory }).validate({ dataset: graph(data) })
      const wanted = all.getObjects(expected as any, `${SH}result`, null)
      assert.equal(String(report.conforms), valueOf(expected, `${SH}conforms`)!.value)
      /* A shape without a name can't be told from this graph */
      const named = (term: Term | undefined) => (term?.termType === 'NamedNode' ? term.value : undefined)
      const found = report.results.map((result) => {
        const { constraintComponent, focusNode, path, value } = result
        /* One of several steps, such as to the members of a list, has no name either. A property without the values that
           it needs has none to say, but the validator can give what should have them */
        return [focusNode.term?.value, path?.length === 1 ? named(path[0]!.predicates[0]) : undefined, path && value?.term?.equals(focusNode.term!) ? undefined : value?.term?.value,
          constraintComponent.value, named((result as any).shape.ptr.term)]
      })
      const said = wanted.map((result) => [...['focusNode', 'resultPath', 'value', 'sourceConstraintComponent', 'sourceShape'].map((name) => valueOf(result, SH + name))]
        .map((term, index) => (index === 1 ? named(term) : term?.value)))
      assert.deepEqual(found.map(String).sort(), said.map(String).sort())
    })
  }
}

test('has a test for every example', () => {
  const examples = all.getGraphs(null, null, null).map(({ value }) => value).filter((name) => name.startsWith('https://example.rdf.link/'))
  assert.deepEqual(examples.filter((name) => !tested.has(name)), [])
  assert.ok(examples.length > 40)
})
