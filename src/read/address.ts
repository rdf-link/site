/* What the names in a site's files stand for: the same as in its JSON-LD context, for what has to
   be found before there is RDF. */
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

/* The full address, or URN, that a name stands for: the address of a page or a file, the
   identifier of a page, or link: and the name of a reference */
export function resolve(name: string, { prefix, uri }: INamespace): string {
  if (name.startsWith('link:')) return `urn:link:${prefix}:${name.slice('link:'.length)}`
  return /^[a-z][a-z0-9+.-]*:/i.test(name) ? name : uri + name.replace(/^\//, '')
}
