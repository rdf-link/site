import { LiteralAs, LiteralFrom, Mapping, TermWrapper } from '@rdfjs/wrapper'
import { RESOURCE } from '../../vocabulary/mod.ts'
import type { IDescribable } from './IDescribable.ts'

/**
 * Something that can have a title and a description (`resource:Describable`).
 *
 * A class with another base, such as `File`, would implement {@link IDescribable} instead.
 *
 * @see https://ns.rdf.link/resource/Describable
 */
export class Describable extends TermWrapper implements IDescribable {
  /**
   * The titles (`resource:title`), by language tag, such as `en`.
   */
  get title(): Map<string, string> {
    return Mapping.languageDictionary(this, RESOURCE.title, LiteralAs.langTuple, LiteralFrom.langTuple)
  }

  /**
   * The descriptions (`resource:description`), by language tag, such as `en`.
   */
  get description(): Map<string, string> {
    return Mapping.languageDictionary(this, RESOURCE.description, LiteralAs.langTuple, LiteralFrom.langTuple)
  }
}
