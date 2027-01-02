import { DatasetWrapper } from '@rdfjs/wrapper'
import { FILE } from '../../vocabulary/mod.ts'
import { distinct } from '../internal/distinct.ts'
import { File } from './File.ts'
import { Format } from './Format.ts'

/**
 * A dataset that holds files described with RDF Link terms.
 *
 * @see https://ns.rdf.link/file/
 */
export class FileDataset extends DatasetWrapper {
  /**
   * The files in the dataset: instances of `file:File`.
   *
   * `file:format` is not enough to find a file, as pages can have it too.
   */
  get files(): Iterable<File> {
    return distinct([
      this.instancesOf(FILE.File, File),
    ])
  }

  /**
   * The formats in the dataset: instances of `file:Format`, subjects of `file:mediaType` or `file:extension`, and objects of `file:format`.
   */
  get formats(): Iterable<Format> {
    return distinct([
      this.instancesOf(FILE.Format, Format),
      this.subjectsOf(FILE.mediaType, Format),
      this.subjectsOf(FILE.extension, Format),
      this.objectsOf(FILE.format, Format),
    ])
  }
}
