/* What several things of a type are called, in lists. Others show without a name of their own. */
import type { Type } from '../../../model/mod.ts'

const PLURALS: Record<string, string> = {
  Article: 'articles',
  Author: 'authors',
  Collection: 'collections',
  CollectionPage: 'collection pages',
  Endpoint: 'endpoints',
  PageSeries: 'series',
  Reference: 'references',
  Tag: 'tags',
}

/* Undefined for a type that isn't here */
export const pluralOf = (type: Type | undefined): string | undefined => type && (PLURALS[type.name] ?? (type.is('Reference') ? PLURALS.Reference : undefined))
