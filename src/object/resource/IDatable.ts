import type { ResourceDate } from './ResourceDate.ts'

/**
 * Something that can have dates (`resource:Datable`), such as a page, a file or a reference.
 *
 * Each is read from an `xsd:date` or `xsd:dateTime`, and written as an `xsd:dateTime` from a `Date`, or as either from text, such as `"2026-01-02"`.
 *
 * @see https://ns.rdf.link/resource/Datable
 */
export interface IDatable {
  /** When it was created (`resource:dateCreated`), which can be before it was first published. */
  get dateCreated(): ResourceDate | undefined
  set dateCreated(value: Date | string | undefined)
  /** When it was first published (`resource:dateIssued`). */
  get dateIssued(): ResourceDate | undefined
  set dateIssued(value: Date | string | undefined)
  /** When it was last changed (`resource:dateModified`). */
  get dateModified(): ResourceDate | undefined
  set dateModified(value: Date | string | undefined)
}
