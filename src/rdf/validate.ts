/* Checks the graph of a site: that it conforms to the shapes, and that everything of the site that it
   names is there. Each problem starts with the file that says it, and the key it has there. */
import type { Term } from '@rdfjs/types'
import { RDF } from '@rdf-link/vocabulary'
import { DataFactory, Store, type Quad, type Quad_Subject } from 'n3'
import { Validator, type Result } from 'shacl-engine'
import { placeOf as placeOfEntry, type IEntry, type Names } from '../read/mod.ts'
import { localName } from '../utils/words.ts'
import { PAGE, RESOURCE } from '../vocabulary/mod.ts'

const factory = { ...DataFactory, dataset: () => new Store() }

/* Whose objects are classes, rather than things of the site */
const TERMS: string[] = [RDF.type, PAGE.memberType]

/* What the validator says, for a shape that has no message in English, in the words of the other checks */
const PLAIN: [RegExp, (...found: string[]) => string][] = [
  [/^Less than 1 values$/, () => 'is missing'],
  [/^Less than (\d+) values$/, (count) => `must have ${count} values or more`],
  [/^More than 1 values$/, () => 'must have a single value'],
  [/^More than (\d+) values$/, (count) => `must have ${count} values at most`],
  [/^Value is not in (.*)$/, (values) => `must be one of ${values}`],
  [/^Value is not greater than or equal to (.*)$/, (least) => `must be ${least} or more`],
  [/^Value is not less than or equal to (.*)$/, (most) => `must be ${most} or less`],
  [/^Value does not match pattern "(.*)"$/, (pattern) => `must match ${pattern}`],
  [/^Value does not have (?:datatype|node kind|shape) (.*)$/, (kind) => `must be of the kind ${kind}`],
  /* Texts in no language that the site says */
  [/^Language "und" used more than once$/, () => 'must have a single value'],
  [/^Language "(.*)" used more than once$/, (language) => `must have a single text in ${language}`],
]

/* Terms by their names, and numbers without their datatypes */
const withoutAddresses = (text: string) => text.replace(/"([^"]*)"\^\^<[^>]*>/g, '$1').replace(/<?https?:\/\/[^\s,>]*[/#](\w+)>?/g, '$1')

const inPlainWords = (text: string): string => {
  for (const [pattern, say] of PLAIN) {
    const found = pattern.exec(text)
    if (found) return say(...found.slice(1))
  }
  return text
}

export async function problemsIn(data: Store, shapes: Store, entries: IEntry[], { namespace: { uri, urn } }: Names): Promise<string[]> {
  const byId = new Map(entries.map((entry) => [entry.id, entry]))

  /* Where something is written: by its own entry, or that of what refers to it */
  const placeOf = (term: Term, keys: string[] = []): string => {
    const entry = byId.get(term.value)
    if (entry) return [placeOfEntry(entry), ...keys].join(': ')
    const [referring] = data.getQuads(null, null, term as Quad, null)
    if (!referring) return [term.value, ...keys].join(': ')
    /* The parts of a list have no name */
    const isPart = referring.predicate.value === RDF.first || referring.predicate.value === RDF.rest
    return placeOf(referring.subject, isPart ? keys : [localName(referring.predicate.value), ...keys])
  }

  /* As it is written: a name, which that of a reference has link: before */
  const show = ({ value }: Term) => (value.startsWith(`${urn}:`) ? value.slice(urn.length + 1).replace(/^reference:/, 'link:').replace(/^(?!link:)[^:]*:/, '') : value.startsWith(uri) ? value.slice(uri.length - 1) : value.startsWith('https://ns.rdf.link/') ? localName(value) : value)

  const explain = ({ constraintComponent, focusNode, message, path, value }: Result): string => {
    /* What the shape says, in English, or else the validator, with addresses in full */
    const said = message.find(isEnglish) ?? message[0]
    const key = path?.map(({ predicates }) => localName(predicates[0]?.value ?? ''))[0]
    const problem = said ? (isEnglish(said) ? said.value : inPlainWords(withoutAddresses(said.value))) : `does not meet its ${localName(constraintComponent.value).replace(/ConstraintComponent$/, '')} constraint`
    return `${placeOf(focusNode.term!, key ? [key] : [])}${said && !isEnglish(said) && key ? ' ' : ': '}${problem}${value?.term && value.term.termType !== 'BlankNode' && !value.term.equals(focusNode.term) ? ` (${show(value.term)})` : ''}`
  }

  const isThere = ({ object, predicate }: Quad) => {
    if (object.termType !== 'NamedNode' || TERMS.includes(predicate.value) || !(object.value.startsWith(uri) || !/^(https?|mailto|urn|tel):/.test(object.value) || object.value.startsWith(`${urn}:`))) return true
    /* A reference can be to a place in a page */
    const address = predicate.value === RESOURCE.target ? object.value.replace(/#.*$/, '') : object.value
    return data.countQuads(DataFactory.namedNode(address) as Quad_Subject, null, null, null) > 0
  }

  const missing = [...data].filter((quad) => !isThere(quad as Quad))
  /* What isn't there has no class either, which would be the same problem twice */
  const isMissing = ({ value }: Result) => value?.term && missing.some(({ object }) => object.equals(value.term))

  const { results } = await new Validator(shapes, { factory }).validate({ dataset: data })
  return [...new Set([
    ...missing.map(({ object, predicate, subject }) => `${placeOf(subject, predicate.value === RDF.first ? [] : [localName(predicate.value)])} names ${show(object)}, which is not on this site`),
    ...results.filter((result) => !isMissing(result)).map(explain),
  ])]
}

const isEnglish = (term: Term) => 'language' in term && term.language === 'en'
