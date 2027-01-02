import type { IDatable } from '../resource/IDatable.ts'
import type { IDereferenceable } from '../resource/IDereferenceable.ts'
import type { IIdentifiable } from '../resource/IIdentifiable.ts'
import type { IPublishable } from '../resource/IPublishable.ts'
import type { Format } from './Format.ts'

/**
 * A file at a fixed address, in a single format (`file:File`).
 *
 * @see https://ns.rdf.link/file/File
 */
export interface IFile extends IDereferenceable, IPublishable, IDatable, IIdentifiable {
  /** Its format, such as `file:Jpeg`. */
  format: Format | undefined
}
