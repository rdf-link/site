/* The authors that a page or a site names, in order, without those that are not
   there. */
import { list } from './list.ts'
import type { IAuthor, ISite, OneOrMore } from '../type/mod.ts'

export default function authorsNamed(site: ISite, names: OneOrMore<string> | null | undefined): IAuthor[] {
  return list(names).map(site.findAuthor).filter((author) => author !== undefined)
}
