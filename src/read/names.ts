/* The addresses, or URNs, that the names in a site's files stand for. */
import type { Type, Types } from '../model/mod.ts'
import { list } from '../utils/list.ts'
import { isObject } from '../utils/object.ts'
import { fileName } from '../utils/words.ts'
import type { Values } from './folder.ts'

export interface INamespace {
  /* What the URI of each thing starts with, such as https://notes.rdf.link/ */
  uri: string
  /* What stands for it, such as notes */
  prefix: string
  /* What the URN of each thing without an address starts with, such as urn:link:notes */
  urn: string
}

/* By default, the prefix is the first part of the site's host that says which it is, such as notes for
   notes.rdf.link */
export function namespaceOf({ namespacePrefix, namespaceUri, url, urn }: Values): INamespace {
  const [name = ''] = new URL(String(url)).hostname.replace(/^www\./, '').split('.')
  const prefix = String(namespacePrefix ?? (/^[a-z][a-z0-9-]*$/i.test(name) ? name : 'site'))
  return { uri: String(namespaceUri ?? `${url}/`), prefix, urn: isUrn(urn) ? urn : `urn:link:${prefix}` }
}

/* One that isn't is a mistake, which the shapes find */
const isUrn = (value: unknown): value is string => typeof value === 'string' && /^urn:[a-z0-9-]+:\S+$/i.test(value)

export class Names {
  readonly namespace: INamespace
  readonly #types: Types
  /* The addresses of the things that have one of their own, or other names, by the name of each type that
     they are of */
  readonly #known = new Map<string, Map<string, string>>()

  constructor(namespace: INamespace, types: Types) {
    this.namespace = namespace
    this.#types = types
  }

  /* A thing of a type, by its name, and by the values of the property that things of the type go by too */
  add({ lineage, namedBy }: Type, name: string, values: Values, id: string): void {
    for (const type of lineage) {
      const known = this.#known.get(type.name) ?? new Map<string, string>()
      this.#known.set(type.name, known)
      for (const one of [name, ...(namedBy ? list(values[namedBy]).flatMap((value) => (isObject(value) ? Object.values(value) : value)).map(String) : [])]) known.set(one, id)
    }
  }

  /* Of a page or a file: its address, or its identifier. Of a reference: link: and its name. Anything
     elsewhere has its full address */
  resolve(name: string): string {
    const { uri, urn } = this.namespace
    if (name.startsWith('link:')) return `${urn}:reference:${name.slice('link:'.length)}`
    return /^[a-z][a-z0-9+.-]*:/i.test(name) ? name : uri + name.replace(/^\//, '')
  }

  /* Of a thing of a type, by its name, and that of the type. A type itself is one of Class */
  idOf(name: string, type: string): string {
    if (type === 'Class') return this.#types.get(name)?.class ?? this.resolve(name)
    const isAddress = /^(\/|[a-z][a-z0-9+.-]*:)/i.test(name)
    /* A page comes before a collection with the same name */
    const known = this.#known.get(type)?.get(name)
    if (type === 'Referenceable' && known !== undefined && known === this.#known.get('Collection')?.get(name) && this.#known.get('Page')?.has(`/${name}`)) return this.resolve(name)
    return known ?? (isAddress ? this.resolve(name) : this.#default(name, this.#types.get(type)))
  }

  /* That of what its site describes: the one that is written, its address, or its URN, or else what is made of its name */
  idFor({ name, type, values: { id, url, urn } }: { name: string, type: Type, values: Values }): string {
    const written = id ?? (type.is('Dereferenceable') ? url : undefined) ?? urn
    return written ? this.resolve(String(written)) : this.idOf(name, type.name)
  }

  /* A page or a file is at its address, and a term in the vocabulary of its class. Anything else that can have an
     identifier has a URN. Those that only say what others can have, such as Referenceable, are named as pages are */
  #default(name: string, type: Type | undefined): string {
    if (!type || type.is('Page') || type.is('File')) return this.resolve(name)
    if (type.isOwn || (type.is('Identifiable') && !type.name.endsWith('able'))) return `${this.namespace.urn}:${fileName(type.name)}:${name}`
    return type.is('Concept') ? type.vocabulary + name : this.resolve(name)
  }
}
