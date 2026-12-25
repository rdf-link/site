/* The pages that references name, as in site.reference, without those that name
   none. */
import { list } from './list.ts'
import type { ISite, OneOrMore } from '../type/mod.ts'

export default function references(site: ISite, names: OneOrMore<string> | null | undefined) {
  return list(names).map(site.reference).filter((reference) => reference !== undefined)
}
