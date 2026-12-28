/* The addresses, or URNs, that the names in a site's files stand for. */
import type { Type, Types } from '../model/mod.ts'
import { list } from '../utils/list.ts'
import type { Values } from './folder.ts'

export interface INamespace {
  /* What the URI of each thing starts with, such as https://notes.rdf.link/ */
  uri: string
  /* What stands for it, such as notes */
  prefix: string
}

/* By default, the prefix is the first part of the site's host that says which it is, such as notes for
   notes.rdf.link */
export function namespaceOf({ namespacePrefix, namespaceUri, url }: Values): INamespace {
  const [name = ''] = new URL(String(url)).hostname.replace(/^www\./, '').split('.')
  return { uri: String(namespaceUri ?? `${url}/`), prefix: String(namespacePrefix ?? (/^[a-z][a-z0-9-]*$/i.test(name) ? name : 'site')) }
}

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
      for (const one of [name, ...(namedBy ? list(values[namedBy]).map(String) : [])]) known.set(one, id)
    }
  }

  /* Of a page or a file: its address, or its identifier. Of a reference: link: and its name. Anything
     elsewhere has its full address */
  resolve(name: string): string {
    const { prefix, uri } = this.namespace
    if (name.startsWith('link:')) return `urn:link:${prefix}:${name.slice('link:'.length)}`
    return /^[a-z][a-z0-9+.-]*:/i.test(name) ? name : uri + name.replace(/^\//, '')
  }

  /* Of a thing of a type, by its name, and that of the type. A type itself is one of Class */
  idOf(name: string, type: string): string {
    if (type === 'Class') return this.#types.get(name)?.class ?? this.resolve(name)
    const isAddress = /^(\/|[a-z][a-z0-9+.-]*:)/i.test(name)
    return this.#known.get(type)?.get(name) ?? this.resolve(isAddress ? name : (this.#types.get(type)?.uriSpace ?? '') + name)
  }
}
