import type { Ordering } from './Ordering.ts'

/**
 * Something whose members can be put in order (`resource:Orderable`), such as a collection.
 *
 * @see https://ns.rdf.link/resource/Orderable
 */
export interface IOrderable {
  /** What its members are in the order of (`resource:orderBy`): the first, then the next for those with the same value. */
  orderBy: Ordering[] | undefined
}
