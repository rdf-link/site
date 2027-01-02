import { OptionalFrom, TermWrapper } from '@rdfjs/wrapper'
import { RESOURCE } from '../../vocabulary/mod.ts'
import type { Constructor } from '../internal/Constructor.ts'
import { setDate } from '../internal/setDate.ts'
import type { IDatable } from './IDatable.ts'
import { ResourceDate } from './ResourceDate.ts'

/**
 * A class with dates too, for one that already has another base, such as `Page`: `class Page extends datable(Referenceable)`.
 */
export function datable<Base extends Constructor<TermWrapper>>(Base: Base): Base & Constructor<IDatable> {
  return class extends Base implements IDatable {
    get dateCreated(): ResourceDate | undefined {
      return OptionalFrom.subjectPredicate(this, RESOURCE.dateCreated, ResourceDate.as)
    }

    set dateCreated(value: Date | string | undefined) {
      setDate(this, RESOURCE.dateCreated, value)
    }

    get dateIssued(): ResourceDate | undefined {
      return OptionalFrom.subjectPredicate(this, RESOURCE.dateIssued, ResourceDate.as)
    }

    set dateIssued(value: Date | string | undefined) {
      setDate(this, RESOURCE.dateIssued, value)
    }

    get dateModified(): ResourceDate | undefined {
      return OptionalFrom.subjectPredicate(this, RESOURCE.dateModified, ResourceDate.as)
    }

    set dateModified(value: Date | string | undefined) {
      setDate(this, RESOURCE.dateModified, value)
    }
  }
}

/**
 * Something that can have dates (`resource:Datable`).
 *
 * @see https://ns.rdf.link/resource/Datable
 */
export class Datable extends datable(TermWrapper) {}
