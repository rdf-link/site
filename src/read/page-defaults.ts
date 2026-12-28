/* What a page has when it doesn't set it, from pageDefaults in config.yml: the values for every
   page, then those of the overrides for its type, then those of the overrides for the page
   itself. They are only configuration, which the site's RDF doesn't have: each page has the
   properties that it ends up with. */
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { pageUrl } from '../utils/url.ts'
import type { Values } from './folder.ts'

/* The types that a page is of. The feed is a collection page too */
const typesOf = (type: unknown) => (type === 'FeedPage' ? [type, 'CollectionPage'] : [type])

/* For any page of a type */
export function forType(type: unknown, pageDefaults: unknown): Values {
  const { override, ...values } = entriesOf(pageDefaults)
  return Object.assign({}, values, ...list(override).map(entriesOf).filter(({ targetClass }) => typesOf(type).some((name) => list(targetClass).includes(name))).map(withoutTargets))
}

/* For the page at an address */
export const forPage = (url: string, pageDefaults: unknown): Values =>
  Object.assign({}, ...list(entriesOf(pageDefaults).override).map(entriesOf).filter(({ targetNode }) => list(targetNode).some((name) => pageUrl(String(name)) === url)).map(withoutTargets))

/* Without what says which pages they are for */
export function withoutTargets({ targetClass: _class, targetNode: _node, ...values }: Values): Values {
  return values
}
