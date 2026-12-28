/* What there is to publish: the site, an object that reads its knowledge graph, and what RDF has no
   place for, which its pages and files are written with. */
import type { Site } from '@rdf-link/object/site'
import type { Store } from 'n3'
import type { ITemplate } from '../template/mod.ts'
import type { Types } from './objects.ts'

export interface IPublication {
  /* Its pages, files, authors, collections and references are objects that read the same graph */
  site: Site
  /* The classes of its things, with those of its own */
  types: Types
  /* By name: those of this package, and of the site, which come first */
  templates: Record<string, ITemplate>
  /* The Markdown file of each page that has one, by the address of the page, with the front matter
     that it ends up with */
  files: ReadonlyMap<string, { file: string, text: string, values: Record<string, unknown> }>
  /* The graph of each page, by its address: see rdf/graph.ts */
  graphs: ReadonlyMap<string, Store>
  /* The shapes of its own types */
  shapes: Store
  /* The addresses of the pages that it leaves out, and the names of references to them, which Markdown can
     still have */
  leftOut: ReadonlySet<string>
}
