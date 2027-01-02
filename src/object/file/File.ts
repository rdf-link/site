import { LiteralAs, LiteralFrom, OptionalAs, OptionalFrom, TermAs, TermFrom } from '@rdfjs/wrapper'
import { FILE, RESOURCE } from '../../vocabulary/mod.ts'
import { setDate } from '../internal/setDate.ts'
import { Datable } from '../resource/Datable.ts'
import { identifiable } from '../resource/Identifiable.ts'
import { ResourceDate } from '../resource/ResourceDate.ts'
import { Format } from './Format.ts'
import type { IFile } from './IFile.ts'

/**
 * A file at a fixed address, in a single format (`file:File`), such as an image.
 *
 * @see https://ns.rdf.link/file/File
 */
export class File extends identifiable(Datable) implements IFile {
  /**
   * The address of the file (`resource:url`), an `xsd:anyURI`, in full or as a path on its site, such as `/img/photo.jpg`.
   */
  get url(): string | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.url, LiteralAs.string)
  }

  set url(value: string | undefined) {
    OptionalAs.object(this, RESOURCE.url, value, LiteralFrom.anyUriString)
  }

  /**
   * Whether the file is published (`resource:isPublished`), whatever its dates. Without it, they say so: see {@link publishStartDate}.
   */
  get isPublished(): boolean | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.isPublished, LiteralAs.boolean)
  }

  set isPublished(value: boolean | undefined) {
    OptionalAs.object(this, RESOURCE.isPublished, value, LiteralFrom.boolean)
  }

  /**
   * When the file starts to be published (`resource:publishStartDate`).
   */
  get publishStartDate(): ResourceDate | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.publishStartDate, ResourceDate.as)
  }

  set publishStartDate(value: Date | string | undefined) {
    setDate(this, RESOURCE.publishStartDate, value)
  }

  /**
   * When the file stops being published (`resource:publishEndDate`).
   */
  get publishEndDate(): ResourceDate | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.publishEndDate, ResourceDate.as)
  }

  set publishEndDate(value: Date | string | undefined) {
    setDate(this, RESOURCE.publishEndDate, value)
  }

  /**
   * The format of the file (`file:format`), such as `file:Jpeg`.
   */
  get format(): Format | undefined {
    return OptionalFrom.subjectPredicate(this, FILE.format, TermAs.instance(Format))
  }

  set format(value: Format | undefined) {
    OptionalAs.object(this, FILE.format, value, TermFrom.instance)
  }
}
