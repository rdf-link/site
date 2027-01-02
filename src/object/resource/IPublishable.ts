import type { ResourceDate } from './ResourceDate.ts'

/**
 * Something that can be published or not (`resource:Publishable`), such as a page or a file.
 *
 * @see https://ns.rdf.link/resource/Publishable
 */
export interface IPublishable {
  /** Whether it is published, whatever its dates. */
  isPublished: boolean | undefined
  /** When it starts to be published. */
  get publishStartDate(): ResourceDate | undefined
  set publishStartDate(value: Date | string | undefined)
  /** When it stops being published. */
  get publishEndDate(): ResourceDate | undefined
  set publishEndDate(value: Date | string | undefined)
}
