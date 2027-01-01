/* A file that isn't a page, with what it is made from, which only this package needs to know. */
import { LiteralAs, LiteralFrom, OptionalFrom, TermAs } from '@rdfjs/wrapper'
import { File } from '@rdf-link/object/file'
import type { Site } from '@rdf-link/object/site'
import { DC } from '@rdf-link/vocabulary'

/* What makes the site a web app, which it can do without. A service worker is only for what is below its own
   address, so that is at the root */
export const MANIFEST = '/manifest.json'
export const SERVICE_WORKER = '/service-worker.js'

export const hasAsset = (site: Site, address: string): boolean => [...site.assets].some(({ url }) => url === address)

export class Asset extends File {
  /* In order, as in data/asset.yml */
  get sources(): string[] {
    return [...OptionalFrom.subjectPredicate(this, DC.source, TermAs.list(this, DC.source, LiteralAs.string, LiteralFrom.string)) ?? []]
  }
}
