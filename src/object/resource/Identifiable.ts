import { LiteralAs, LiteralFrom, OptionalAs, OptionalFrom, TermWrapper } from '@rdfjs/wrapper'
import { RESOURCE } from '../../vocabulary/mod.ts'
import type { Constructor } from '../internal/Constructor.ts'
import type { IIdentifiable } from './IIdentifiable.ts'

/**
 * A class with identifiers too, for one that already has another base, such as `Tag`: `class Tag extends identifiable(Describable)`.
 */
export function identifiable<Base extends Constructor<TermWrapper>>(Base: Base): Base & Constructor<IIdentifiable> {
  return class extends Base implements IIdentifiable {
    get identifier(): string | undefined {
      return OptionalFrom.subjectPredicate(this, RESOURCE.identifier, LiteralAs.string)
    }

    set identifier(value: string | undefined) {
      OptionalAs.object(this, RESOURCE.identifier, value, LiteralFrom.string)
    }

    get urn(): string | undefined {
      return OptionalFrom.subjectPredicate(this, RESOURCE.urn, LiteralAs.string) ?? (/^urn:/i.test(this.value) ? this.value : undefined)
    }

    set urn(value: string | undefined) {
      OptionalAs.object(this, RESOURCE.urn, value, LiteralFrom.anyUriString)
    }
  }
}

/**
 * Something that can have identifiers (`resource:Identifiable`).
 *
 * @see https://ns.rdf.link/resource/Identifiable
 */
export class Identifiable extends identifiable(TermWrapper) {}
