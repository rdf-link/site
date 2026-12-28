/* The properties that the search window filters pages by. */
import { LiteralAs, RequiredFrom, TermWrapper } from '@rdfjs/wrapper'
import type { Site } from '@rdf-link/object/site'
import { RDFS } from '@rdf-link/vocabulary'
import { localName } from '../utils/words.ts'

class Filter extends TermWrapper {
  /* As config.yml has it, such as dateIssued */
  get name(): string {
    return localName(this.value)
  }

  /* What the site calls it */
  get label(): string {
    return RequiredFrom.subjectPredicate(this, RDFS.label, LiteralAs.string)
  }
}

/* In order */
export const filtersOf = ({ dataset, factory, searchFilters }: Site): Filter[] => (searchFilters ?? []).map((address) => new Filter(address, dataset, factory))
