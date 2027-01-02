/* What there is to publish: the site, an object that reads its knowledge graph, and what RDF has no
   place for, which its pages and files are written with. */
import type { Site } from '../object/site/mod.ts'
import type { Store } from 'n3'
import type { Types } from '../model/mod.ts'
import type { ITemplate } from '../view/mod.ts'

export interface IPublication {
  /* Where the sources of its files are: its own folder, then those of its base */
  folders: string[]
  /* Its pages, files, authors, collections and references are objects that read the same graph */
  site: Site
  /* The types of its things, which have the classes of their objects */
  types: Types
  /* By name: those of the base, and of the site, which come first */
  templates: Record<string, ITemplate>
  /* Those of the site's own that nothing has used so far */
  unusedTemplates: Set<string>
  /* The template of each format that any page can have, by its extension */
  formats: ReadonlyMap<string, string>
  /* The Markdown file of each page that has one, by the address of the page, with the front matter
     that it ends up with */
  files: ReadonlyMap<string, { file: string, text: string, values: Record<string, unknown> }>
  /* Whether what it has is from elsewhere, rather than of the site, so that its markup can't be trusted */
  isFromElsewhere?: boolean
  /* The graph of each page, by its address: see rdf/graph.ts */
  graphs: ReadonlyMap<string, Store>
  /* The shapes of its own types */
  shapes: Store
  /* The addresses of the pages that it leaves out, and the names of references to them, which Markdown can
     still have */
  leftOut: ReadonlySet<string>
}
