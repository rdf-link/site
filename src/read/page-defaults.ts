/* What a page has when it doesn't set it, from the pageDefaults of each site.yml: the values for every
   page, then those of the overrides for its type, those for a property that it has, and those for
   the page itself. They are only configuration, which the site's RDF doesn't have: each page has the
   properties that it ends up with. */
import type { Type } from '../model/mod.ts'
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { extensionOf, pageUrl } from '../utils/url.ts'
import type { IEntry } from './entries.ts'
import type { Values } from './folder.ts'

/* Those of the overrides that have a target which is the page */
const overridesFor = (pageDefaults: unknown, target: string, isPage: (name: string) => boolean): Values[] =>
  list(entriesOf(pageDefaults).override).map(entriesOf).filter((override) => list(override[target]).map(String).some(isPage)).map(withoutTargets)

/* For any page of a type. The feed is a collection page too, for one */
function forType(type: Type, pageDefaults: unknown): Values {
  const { override: _override, ...values } = entriesOf(pageDefaults)
  return Object.assign({}, values, ...overridesFor(pageDefaults, 'targetClass', (name) => type.is(name)))
}

/* For any page that has a property itself, such as versionOf */
const forProperties = (values: Values, pageDefaults: unknown): Values => Object.assign({}, ...overridesFor(pageDefaults, 'targetSubjectsOf', (name) => (values[name] ?? null) !== null))

/* For the page at an address */
const forPage = (url: string, pageDefaults: unknown): Values => Object.assign({}, ...overridesFor(pageDefaults, 'targetNode', (name) => pageUrl(name) === url))

/* Without what says which pages they are for */
export function withoutTargets({ targetClass: _class, targetNode: _node, targetSubjectsOf: _property, ...values }: Values): Values {
  return values
}

/* A page has what it sets first. What a layer above its own says of that very page comes even before it, as
   that layer has no front matter of the page to set it in */
export function withDefaults({ level, name: url, text, type, values }: IEntry, pageDefaults: unknown[], { title }: Values): Values {
  const all: Values = Object.assign({ template: type.template },
    ...pageDefaults.map((defaults) => forType(type, defaults)),
    ...pageDefaults.map((defaults) => forProperties(values, defaults)),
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
