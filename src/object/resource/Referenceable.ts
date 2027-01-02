import { NamedNodeAs, NamedNodeFrom, OptionalAs, OptionalFrom, SetFrom, TermAs, TermFrom } from '@rdfjs/wrapper'
import { RDF } from '@rdf-link/vocabulary'
import { RESOURCE } from '../../vocabulary/mod.ts'
import { File } from '../file/File.ts'
import { Describable } from './Describable.ts'
import { identifiable } from './Identifiable.ts'

/**
 * Something that can be referred to (`resource:Referenceable`), such as in a navigation: a page or a collection itself, or a reference, internal or external.
 *
 * @see https://ns.rdf.link/resource/Referenceable
 */
export class Referenceable extends identifiable(Describable) {
  /**
   * The IRIs of its types (`rdf:type`), such as `page:Article` or `resource:ExternalReference`.
   */
  get types(): Set<string> {
    return SetFrom.subjectPredicate(this, RDF.type, NamedNodeAs.string, NamedNodeFrom.string)
  }

  /**
   * The image that stands for it where it is referred to (`resource:icon`).
   */
  get icon(): File | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.icon, TermAs.instance(File))
  }

  set icon(value: File | undefined) {
    OptionalAs.object(this, RESOURCE.icon, value, TermFrom.instance)
  }
}
