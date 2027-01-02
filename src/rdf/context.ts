/* The JSON-LD context of a site: what the keys of its files are in RDF, by the type of the thing that has
   them, from its models. A thing in another, such as a contribution, can have the keys of both. */
import type { Property, Types } from '../model/mod.ts'
import { LISTS } from './ontology.ts'

/* What only this package needs is in order too, as it is written: no ontology has it */
const termOf = ({ isInternal, path, term }: Property): object => ({ ...term, ...((isInternal || LISTS.has(path)) && { '@container': '@list' }) })

export const contextOf = (types: Types): object => ({
  id: '@id',
  type: '@type',
  ...Object.fromEntries(types.all.map((type) => [type.name, {
    '@id': type.class,
    '@context': { '@propagate': true, ...Object.fromEntries([...type.properties.values()].map((property) => [property.name, termOf(property)])) },
  }])),
})
