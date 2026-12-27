/* How a site's files are written: what each of its types can have, as it is called there,
   with the term that it is in RDF. These are what content/check.ts checks, and what the
   types of what is written, in type/i_written.ts, are worked out from. What the RDF can be
   is for the shapes of @rdf-link/shapes to say, not for these.

   They have the keys that a site declares its own types with, in its type folder, and
   others: see IDefaultPropertyEntry. They are the site itself, in Site, what any page has, in
   Page, the types of page that this is enough for, with what they declare, those of data, and
   the declarations themselves, in NodeShape and PropertyShape, which give the keys used here
   their addresses in SHACL. */
import type { IDefaultTypeEntry } from '../type/mod.ts'
import { Author } from './author.ts'
import { Collection } from './collection.ts'
import { Documentation } from './documentation.ts'
import { FeedPage } from './feed-page.ts'
import { File } from './file.ts'
import { Format } from './format.ts'
import { Link } from './link.ts'
import { NodeShape } from './node-shape.ts'
import { PageContribution } from './page-contribution.ts'
import { PageDefaults } from './page-defaults.ts'
import { PageSeries } from './page-series.ts'
import { Page } from './page.ts'
import { PropertyShape } from './property-shape.ts'
import { RobotsPage } from './robots-page.ts'
import { Site } from './site.ts'

/* The name of the type that a file declares: MusicEvent for music-event */
export const typeName = (file: string) =>
  file.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('')

/* By name, such as PageSeries */
export const DEFAULT_TYPES: Record<string, IDefaultTypeEntry> = {
  Author,
  Collection,
  Documentation,
  FeedPage,
  File,
  Format,
  Link,
  NodeShape,
  PageContribution,
  PageDefaults,
  PageSeries,
  Page,
  PropertyShape,
  RobotsPage,
  Site,
}

/* The types of page that aren't declared here, as they have what Page has */
export const PAGE_TYPES: readonly string[] = ['Article', 'CollectionPage', 'Page']

/* The formats that a page can have, by extension. HTML is first, and every page has it */
export const PAGE_FORMATS: readonly string[] = Page.property.format.in
