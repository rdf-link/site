/* The JSON-LD context of a site: what the keys of its files are in RDF, by the type of the thing that has
   them, from its models. A thing in another, such as a contribution, can have the keys of both. */
import type { Types } from '../model/mod.ts'

export const contextOf = (types: Types): object => ({
  id: '@id',
  type: '@type',
  ...Object.fromEntries(types.all.map((type) => [type.name, {
    '@id': type.class,
    '@context': { '@propagate': true, ...Object.fromEntries([...type.properties.values()].map(({ name, term }) => [name, term])) },
  }])),
})
