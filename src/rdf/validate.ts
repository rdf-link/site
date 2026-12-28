/* Checks the graph of a site: that it conforms to the shapes, and that everything of the site that it
   names is there. Each problem starts with the file that says it, and the key it has there. */
import type { Term } from '@rdfjs/types'
import { FILE, PAGE, RDF, RESOURCE, SHACL } from '@rdf-link/vocabulary'
import { DataFactory, Store, type Quad, type Quad_Subject } from 'n3'
import { Validator, type Result } from 'shacl-engine'
import type { IEntry, INamespace } from '../read/mod.ts'
import { localName } from '../utils/words.ts'

const factory = { ...DataFactory, dataset: () => new Store() }

/* Whose objects are classes, or terms, rather than things of the site */
const TERMS: string[] = [RDF.type, PAGE.memberType, FILE.format]

export async function problemsIn(data: Store, shapes: Store, entries: IEntry[], { prefix, uri }: INamespace): Promise<string[]> {
  const byId = new Map(entries.map((entry) => [entry.id, entry]))

  /* Where something is written: by its own entry, or that of what refers to it */
  const placeOf = (term: Term, keys: string[] = []): string => {
    const entry = byId.get(term.value)
    if (entry) return [entry.file, entry.file.startsWith('data/') && entry.name, ...keys].filter(Boolean).join(': ')
    const [referring] = data.getQuads(null, null, term as Quad, null)
    if (!referring) return [term.value, ...keys].join(': ')
    /* The parts of a list have no name */
    const isPart = referring.predicate.value === RDF.first || referring.predicate.value === RDF.rest
    return placeOf(referring.subject, isPart ? keys : [localName(referring.predicate.value), ...keys])
  }

  const show = ({ value }: Term) => (value.startsWith(`urn:link:${prefix}:`) ? value.replace(`urn:link:${prefix}:`, 'link:') : value.startsWith(uri) ? value.slice(uri.length - 1) : value)

  const explain = ({ constraintComponent, focusNode, message, path, value }: Result): string => {
    /* What the shape says, in English, or else the validator, with addresses in full */
    const said = message.find(isEnglish) ?? message[0]
    const isEmpty = constraintComponent.equals(DataFactory.namedNode(SHACL.MinCountConstraintComponent)) && !message.some(isEnglish)
    const key = path?.map(({ predicates }) => localName(predicates[0]?.value ?? ''))[0]
    const problem = isEmpty ? 'is missing, or has too few values' : said?.value.replace(/https?:\/\/[^\s,]*[/#](?=\w)/g, '') ?? `does not meet its ${localName(constraintComponent.value).replace(/ConstraintComponent$/, '')} constraint`
    return `${placeOf(focusNode.term!, key ? [key] : [])}: ${problem}${value?.term && !value.term.equals(focusNode.term) ? ` (${show(value.term)})` : ''}`
  }

  const isThere = ({ object, predicate }: Quad) => {
    if (object.termType !== 'NamedNode' || TERMS.includes(predicate.value) || !(object.value.startsWith(uri) || !/^(https?|mailto|urn|tel):/.test(object.value) || object.value.startsWith(`urn:link:${prefix}:`))) return true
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
