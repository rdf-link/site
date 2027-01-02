import { RequiredAs, RequiredFrom, TermAs, TermFrom } from '@rdfjs/wrapper'
import { PAGE } from '../../vocabulary/mod.ts'
import { Author } from './Author.ts'
import { Describable } from '../resource/Describable.ts'

/**
 * What someone other than its author did for a page (`page:PageContribution`), such as reviewing it.
 *
 * @see https://ns.rdf.link/page/PageContribution
 */
export class PageContribution extends Describable {
  /**
   * Who made the contribution (`page:author`).
   */
  get author(): Author {
    return RequiredFrom.subjectPredicate(this, PAGE.author, TermAs.instance(Author))
  }

  set author(value: Author) {
    RequiredAs.object(this, PAGE.author, value, TermFrom.instance)
  }

}
