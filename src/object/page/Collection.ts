import { LiteralAs, LiteralFrom, NamedNodeAs, NamedNodeFrom, OptionalAs, OptionalFrom, SetFrom, TermAs, TermFrom, TermWrapper } from '@rdfjs/wrapper'
import { RDF } from '@rdf-link/vocabulary'
import { PAGE, RESOURCE } from '../../vocabulary/mod.ts'
import { setList } from '../internal/list.ts'
import { Endpoint } from '../resource/Endpoint.ts'
import type { IOrderable } from '../resource/IOrderable.ts'
import { Ordering } from '../resource/Ordering.ts'
import { Referenceable } from '../resource/Referenceable.ts'

/** The value of a parameter of a query, or `null` for one that is for the reader to give. */
export type QueryParameter = string | number | boolean | null

/**
 * A set of things that pages can show (`page:Collection`), such as every article of a site, or the results of a query. It is not a page: see `CollectionPage`.
 *
 * @see https://ns.rdf.link/page/Collection
 */
export class Collection extends Referenceable implements IOrderable {
  /**
   * What its members are in the order of (`resource:orderBy`): each a property, such as `resource:dateIssued`, and its direction.
   */
  get orderBy(): Ordering[] | undefined {
    return OptionalFrom.subjectPredicate(this, RESOURCE.orderBy, TermAs.list(this, RESOURCE.orderBy, TermAs.instance(Ordering), TermFrom.instance))
  }

  set orderBy(value: Ordering[] | undefined) {
    setList(this, RESOURCE.orderBy, value, TermAs.instance(Ordering), TermFrom.instance)
  }

  /**
   * The IRIs of the classes whose members the collection has (`page:memberType`), such as `page:Article`.
   */
  get memberTypes(): Set<string> {
    return SetFrom.subjectPredicate(this, PAGE.memberType, NamedNodeAs.string, NamedNodeFrom.string)
  }

  /**
   * What is in the collection (`page:member`), in no order: pages, authors or anything else. Those of a series are in its `pages` instead, in order.
   */
  get members(): Set<TermWrapper> {
    return SetFrom.subjectPredicate(this, PAGE.member, TermAs.instance(TermWrapper), TermFrom.instance)
  }

  /**
   * The endpoint that answers its query (`page:endpoint`).
   */
  get endpoint(): Endpoint | undefined {
    return OptionalFrom.subjectPredicate(this, PAGE.endpoint, TermAs.instance(Endpoint))
  }

  set endpoint(value: Endpoint | undefined) {
    OptionalAs.object(this, PAGE.endpoint, value, TermFrom.instance)
  }

  /**
   * The text of the query whose results are its members, in SPARQL (`page:query`), for those that come from one.
   */
  get query(): string | undefined {
    return OptionalFrom.subjectPredicate(this, PAGE.query, LiteralAs.string)
  }

  set query(value: string | undefined) {
    OptionalAs.object(this, PAGE.query, value, LiteralFrom.string)
  }

  /**
   * The values of the parameters of the query, by name (`page:parameter`), an `rdf:JSON`. One that is `null` is for the reader to give.
   */
  get parameters(): Record<string, QueryParameter> | undefined {
    return OptionalFrom.subjectPredicate(this, PAGE.parameter, ({ value }) => JSON.parse(value) as Record<string, QueryParameter>)
  }

  set parameters(value: Record<string, QueryParameter> | undefined) {
    OptionalAs.object(this, PAGE.parameter, value, (parameters, factory) => factory.literal(JSON.stringify(parameters), factory.namedNode(RDF.JSON)))
  }
}
