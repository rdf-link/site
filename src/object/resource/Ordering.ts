import { NamedNodeAs, NamedNodeFrom, OptionalAs, OptionalFrom, RequiredAs, RequiredFrom, TermWrapper } from '@rdfjs/wrapper'
import { RESOURCE } from '../../vocabulary/mod.ts'

/**
 * A property that things are in the order of, and its direction (`resource:Ordering`).
 *
 * @see https://ns.rdf.link/resource/Ordering
 */
export class Ordering extends TermWrapper {
  /**
   * The IRI of the property whose values are compared (`resource:orderProperty`), such as `resource:dateIssued`.
   */
  get orderProperty(): string {
    return RequiredFrom.subjectPredicate(this, RESOURCE.orderProperty, NamedNodeAs.string)
  }

  set orderProperty(value: string) {
    RequiredAs.object(this, RESOURCE.orderProperty, value, NamedNodeFrom.string)
  }

  /**
   * The IRI of the direction (`resource:orderDirection`): `resource:Ascending`, as it is without one, or `resource:Descending`.
   */
  get orderDirection(): string | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.orderDirection, NamedNodeAs.string)
  }

  set orderDirection(value: string | undefined) {
    OptionalAs.object(this, RESOURCE.orderDirection, value, NamedNodeFrom.string)
  }

  /**
   * Whether the highest value is first, such as the newest date.
   */
  get isDescending(): boolean {
    return this.orderDirection === RESOURCE.Descending
  }
}
