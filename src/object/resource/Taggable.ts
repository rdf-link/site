import { SetFrom, TermAs, TermFrom, TermWrapper } from '@rdfjs/wrapper'
import { RESOURCE } from '../../vocabulary/mod.ts'
import type { Constructor } from '../internal/Constructor.ts'
import type { ITaggable } from './ITaggable.ts'
import { Tag } from './Tag.ts'

/**
 * A class with tags too, for one that already has another base, such as `Page`.
 */
export function taggable<Base extends Constructor<TermWrapper>>(Base: Base): Base & Constructor<ITaggable> {
  return class extends Base implements ITaggable {
    get tags(): Set<Tag> {
      return SetFrom.subjectPredicate(this, RESOURCE.tag, TermAs.instance(Tag), TermFrom.instance)
    }
  }
}

/**
 * Something that can have tags (`resource:Taggable`).
 *
 * @see https://ns.rdf.link/resource/Taggable
 */
export class Taggable extends taggable(TermWrapper) {}
