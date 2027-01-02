/**
 * Something that can have an address that it is found at (`resource:Dereferenceable`), such as a page, a file or an endpoint.
 *
 * @see https://ns.rdf.link/resource/Dereferenceable
 */
export interface IDereferenceable {
  /** Its address, in full or as a path on its site, such as `/about`. */
  url: string | undefined
}
