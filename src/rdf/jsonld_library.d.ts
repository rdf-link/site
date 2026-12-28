/* It has no types of its own: these are of what this package uses */
declare module 'jsonld' {
  import type { Quad } from '@rdfjs/types'

  interface Options {
    documentLoader: (url: string) => Promise<never>
    safe: boolean
  }

  const jsonld: { toRDF(document: object, options: Options): Promise<Quad[]> }
  export default jsonld
}
