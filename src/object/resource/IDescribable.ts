/**
 * Something that can have a title and a description (`resource:Describable`), such as a page, a collection or a site.
 *
 * @see https://ns.rdf.link/resource/Describable
 */
export interface IDescribable {
  /** Its titles, by language tag, such as `en`. */
  readonly title: Map<string, string>
  /** Its descriptions, by language tag, such as `en`. */
  readonly description: Map<string, string>
}
