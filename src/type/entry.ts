/* Something of the site's own data. Its url is that of a page about it, which can be on another site,
   rather than one that it is published at, as that of a page is. */
import { Page } from '@rdf-link/object/page'
import { SCHEMA } from '@rdf-link/vocabulary'
import { LiteralAs, OptionalFrom } from '@rdfjs/wrapper'

export class Entry extends Page {
  override get url(): string | undefined {
    return OptionalFrom.subjectPredicate(this, SCHEMA.url, LiteralAs.string)
  }

  override set url(_value: string | undefined) {
    throw new Error('It is only read')
  }
}
