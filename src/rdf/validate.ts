/* Checks the RDF of a site against its shapes. What is written is already checked, with the file
   and the name of each property, by content/check.ts: this finds what only shows once it is
   all together, such as a page that two others give different languages, and what the
   site's own objects or this package get wrong. */
import type { Term } from '@rdfjs/types'
import { DataFactory, Store } from 'n3'
import { Validator, type Result } from 'shacl-engine'
import { SiteError } from '../content/mod.ts'
import { localName } from '../utils/words.ts'

const factory = { ...DataFactory, dataset: () => new Store() }

export async function validate(data: Store, shapes: Store): Promise<void> {
  const { conforms, results } = await new Validator(shapes, { factory }).validate({ dataset: data })
  if (!conforms) throw new SiteError(['The site has data that its shapes do not allow:', ...new Set(results.map((result) => `- ${explain(result)}`))].join('\n'))
}

/* What has the problem, the property, the message and the value, such as
   https://example.org/one: status: Value is not one of ... */
function explain({ focusNode, path, constraintComponent, message, value }: Result): string {
  const [said] = [...message].sort((a, b) => Number(isEnglish(b)) - Number(isEnglish(a)))
  const problem = said?.value ?? `does not meet its ${localName(constraintComponent.value).replace(/ConstraintComponent$/, '')} constraint`
  return [
    focusNode.term?.termType === 'BlankNode' ? 'something without an address' : focusNode.term?.value,
    path?.map(({ predicates }) => localName(predicates[0]?.value ?? '')).at(0),
    value?.term && !value.term.equals(focusNode.term) ? `${problem} (${value.term.value})` : problem,
  ].filter(Boolean).join(': ')
}

const isEnglish = (term: Term) => 'language' in term && term.language === 'en'
