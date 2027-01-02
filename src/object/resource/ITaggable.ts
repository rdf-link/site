import type { Tag } from './Tag.ts'

/**
 * Something that can have tags (`resource:Taggable`), such as a page or a reference.
 *
 * @see https://ns.rdf.link/resource/Taggable
 */
export interface ITaggable {
  /** Its tags (`resource:tag`), in no order. */
  readonly tags: Set<Tag>
}
