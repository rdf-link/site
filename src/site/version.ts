/* A page as one of its versions, with what its changelog says of it. */
import { LiteralAs, LiteralFrom, Mapping } from '@rdfjs/wrapper'
import { Page } from '@rdf-link/object/page'
import { NS } from '@rdf-link/vocabulary'

export class Version extends Page {
  /* What changed since the version before, in Markdown, by language */
  get notes(): Map<string, string> {
    return Mapping.languageDictionary(this, `${NS.ADMS.iri}versionNotes`, LiteralAs.langTuple, LiteralFrom.langTuple)
  }
}
