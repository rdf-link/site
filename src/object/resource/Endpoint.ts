import { LiteralAs, LiteralFrom, OptionalAs, OptionalFrom } from '@rdfjs/wrapper'
import { RESOURCE } from '../../vocabulary/mod.ts'
import { Describable } from './Describable.ts'
import type { IDereferenceable } from './IDereferenceable.ts'
import { identifiable } from './Identifiable.ts'

/**
 * A service that answers SPARQL queries at its address (`resource:Endpoint`).
 *
 * @see https://ns.rdf.link/resource/Endpoint
 */
export class Endpoint extends identifiable(Describable) implements IDereferenceable {
  /**
   * The full address that queries are sent to (`resource:url`), an `xsd:anyURI`, such as `https://example.org/sparql`.
   */
  get url(): string | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.url, LiteralAs.string)
  }

  set url(value: string | undefined) {
    OptionalAs.object(this, RESOURCE.url, value, LiteralFrom.anyUriString)
  }
}
