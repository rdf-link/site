/* What the things of a site can have, as its files say it, with the terms of each property in
   RDF, how its values are checked, and the class of its objects. */
import { Author, Collection, Link, PageSeries } from './data.ts'
import { Format } from './format.ts'
import { MEMBER_KINDS } from './member.ts'
import { CollectionPage, FeedPage, Page, PageDefaults, RobotsPage } from './page.ts'
import { Site } from './site.ts'

export type { Check, IKnown } from './rule.ts'
export { show } from './rule.ts'
export { Author, Collection, Entry, Link, PageSeries } from './data.ts'
export { Format, FORMATS, formatOf, type IFormat } from './format.ts'
export { ENTRIES, MEMBER_KINDS, PAGE_TYPES, PAGES, type IMemberKind } from './member.ts'
export { OwnType, PropertyDeclaration, TypeDeclaration, type IObjectExtension, type Kind, type ObjectClass, type OwnProperty } from './own-type.ts'
export { CollectionPage, FeedPage, Page, PageDefaults, pageShape, ROBOTS, RobotsPage } from './page.ts'
export { isPresent } from './property.ts'
export type { Shape, Written } from './shape.ts'
export { Site } from './site.ts'
export { DEFAULT_TEMPLATES, isClassAddress, PAGE_FORMATS, type DefaultTemplate, type IWriter, type ObjectOf } from './value.ts'

/* By name, but for the types of page that have what any page has */
export const SHAPES = { Author, Collection, CollectionPage, FeedPage, Format, Link, Page, PageDefaults, PageSeries, RobotsPage, Site }

/* The names that a site's own types can't have */
export const TYPE_NAMES: ReadonlySet<string> = new Set([...Object.keys(SHAPES), ...MEMBER_KINDS.map(({ type }) => type)])
