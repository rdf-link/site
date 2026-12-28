/* What a page has when it doesn't set it, from the pageDefaults of each site.yml: the values for every
   page, then those of the overrides for its type, then those of the overrides for the page
   itself. They are only configuration, which the site's RDF doesn't have: each page has the
   properties that it ends up with. */
import type { Type } from '../model/mod.ts'
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { extensionOf, pageUrl } from '../utils/url.ts'
import type { IEntry } from './entries.ts'
import type { Values } from './folder.ts'

/* For any page of a type. The feed is a collection page too, for one */
function forType(type: Type, pageDefaults: unknown): Values {
  const { override, ...values } = entriesOf(pageDefaults)
  return Object.assign({}, values, ...list(override).map(entriesOf).filter(({ targetClass }) => list(targetClass).some((name) => type.is(String(name)))).map(withoutTargets))
}

/* For the page at an address */
const forPage = (url: string, pageDefaults: unknown): Values =>
  Object.assign({}, ...list(entriesOf(pageDefaults).override).map(entriesOf).filter(({ targetNode }) => list(targetNode).some((name) => pageUrl(String(name)) === url)).map(withoutTargets))

/* Without what says which pages they are for */
export function withoutTargets({ targetClass: _class, targetNode: _node, ...values }: Values): Values {
  return values
}

/* A page has what it sets first. What a layer above its own says of that very page comes even before it, as
   that layer has no front matter of the page to set it in */
export function withDefaults({ level, name: url, text, type, values }: IEntry, pageDefaults: unknown[], { title }: Values): Values {
  const all: Values = Object.assign({ template: type.template },
    ...pageDefaults.map((defaults) => forType(type, defaults)),
    ...pageDefaults.slice(0, level + 1).map((defaults) => forPage(url, defaults)),
    values,
    ...pageDefaults.slice(level + 1).map((defaults) => forPage(url, defaults)))
  return {
    ...all,
    type: type.name,
    /* One left empty is that of its type */
    template: all.template ?? type.template,
    /* That of the site, for a homepage without one */
    ...(url === '/' && !all.title && { title }),
    /* HTML, for one left empty. Only a page with a Markdown file has that format */
    format: list(all.format ?? 'html').filter((extension) => extension !== 'md' || extensionOf(url) || text !== undefined),
  }
}
