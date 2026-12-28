/* A file that isn't a page, with what it is made from, which only this package needs to know. */
import { LiteralAs, LiteralFrom, OptionalFrom, TermAs } from '@rdfjs/wrapper'
import { File } from '@rdf-link/object/file'
import { DC } from '@rdf-link/vocabulary'

export class Asset extends File {
  /* In order, as in data/asset.yml */
  get sources(): string[] {
    return [...OptionalFrom.subjectPredicate(this, DC.source, TermAs.list(this, DC.source, LiteralAs.string, LiteralFrom.string)) ?? []]
  }
}
