/**
 * Something that can have identifiers (`resource:Identifiable`), such as a page, a file or an author.
 *
 * @see https://ns.rdf.link/resource/Identifiable
 */
export interface IIdentifiable {
  /** What identifies it on its site (`resource:identifier`), such as `lorem`. */
  identifier: string | undefined
  /** Its URN (`resource:urn`), such as `urn:link:example:author:ada`, which can be what it is identified by in RDF. That of a site is the base of those of its things. */
  urn: string | undefined
}
