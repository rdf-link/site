/* What pages can have: in their front matter, and in feed, robots and pageDefaults in
   config.yml. */
import { CollectionPage as CollectionPageObject, FeedPage as FeedPageObject, Page as PageObject, PageContribution, RobotsPage as RobotsPageObject } from '@rdf-link/object/page'
import { PageDefaults as PageDefaultsObject } from '@rdf-link/object/site'
import { FILE, PAGE, RDF, SHACL, SITE } from '@rdf-link/vocabulary'
import type { NamedNode } from 'n3'
import { isDate, timestamp } from '../utils/date.ts'
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import { oneOf, type Check } from './rule.ts'
import { many, optional, ordered, required } from './property.ts'
import { Shape } from './shape.ts'
import {
  AuthorNamed, Bool, CollectionNamed, Count, Day, FileAddress, FileAt, FullAddress, HeadingLevel, LanguageTag, LinkTo, nested, PAGE_FORMATS, PageAddress,
  PageAt, PageCollectionNamed, PageFormat, pageOrPageWith, PageText, PageType, pageWith, PerLanguage, Reference, Tag, TargetType, TemplateNamed, term, Text, Value,
} from './value.ts'

/* What someone other than its author did for a page, such as a review */
const Contribution = new Shape(PageContribution, PAGE.PageContribution, {
  author: required(PAGE.author, AuthorNamed),
  description: required(PAGE.description, PageText),
})

const PriorVersion = new Shape(PageObject, PAGE.Page, {
  version: optional(PAGE.version, Text),
  url: required(PAGE.url, Text, null),
})

const Translation = new Shape(PageObject, PAGE.Page, {
  language: required(PAGE.language, LanguageTag, 'languageTag'),
  url: required(PAGE.url, Text, null),
})

/* HTML is what the address of a page has by default */
const hasHtml: Check = (name, value) => {
  const { format } = entriesOf(value)
  const isFine = format === undefined || format === null || list(format).includes('html') || list(format).some((one) => !PAGE_FORMATS.some((known) => known === one))
  return isFine ? [] : [`${name && `${name}: `}format must have html, with any others`]
}

/* By day when either has no time */
const isInOrder: Check = (name, value) => {
  const { dateIssued, dateModified } = entriesOf(value)
  if (!isDate(dateIssued) || !isDate(dateModified)) return []
  const length = Math.min(dateIssued.length, dateModified.length) === 10 ? 10 : undefined
  return timestamp(dateModified.slice(0, length)) < timestamp(dateIssued.slice(0, length))
    ? [`${name && `${name}: `}dateModified, ${dateModified}, is before dateIssued, ${dateIssued}`] : []
}

/* Any page, by its front matter */
export const Page = new Shape(CollectionPageObject, PAGE.Page, {
  title: required(PAGE.title, PerLanguage),
  description: optional(PAGE.description, PerLanguage),
  type: optional(RDF.type, PageType, null),
  url: optional(PAGE.url, PageAddress),
  /* By extension. Its files say it: see rdf/describe.ts */
  format: many(FILE.format, PageFormat, null),
  template: optional(PAGE.template, TemplateNamed),

  /* What it is about, and who by */
  author: many(PAGE.author, AuthorNamed, 'authors'),
  contribution: many(PAGE.contribution, nested(Contribution), 'contributions'),
  about: many(PAGE.about, FullAddress),
  tag: many(PAGE.tag, Tag, 'tags'),
  language: optional(PAGE.language, LanguageTag, 'languageTag'),
  image: optional(PAGE.image, FileAt),
  imageDescription: optional(PAGE.imageDescription, PerLanguage),

  /* Its publication */
  dateCreated: optional(PAGE.dateCreated, Day),
  dateIssued: optional(PAGE.dateIssued, Day),
  dateModified: optional(PAGE.dateModified, Day),
  version: optional(PAGE.version, Text),
  status: optional(PAGE.status, term(PAGE, 'Draft', 'Stable', 'Archived')),
  published: optional(PAGE.published, Bool),

  /* Other pages */
  parent: ordered(PAGE.parent, PageAt, 'parents'),
  related: many(PAGE.related, LinkTo),
  citation: many(PAGE.citation, Reference, 'citations'),
  priorVersion: many(PAGE.priorVersion, pageOrPageWith(PriorVersion), 'priorVersions'),
  isReplacedBy: optional(PAGE.isReplacedBy, LinkTo, 'replacedBy'),
  translation: many(PAGE.translation, pageWith(Translation), 'translations'),

  /* Only for a CollectionPage */
  collection: optional(PAGE.collection, CollectionNamed),
  pageSize: optional(PAGE.pageSize, Count),

  /* How it shows, and where it is listed */
  headingStyle: optional(PAGE.headingStyle, term(PAGE, 'Numbered')),
  outlineMinLevel: optional(PAGE.outlineMinLevel, HeadingLevel),
  outlineMaxLevel: optional(PAGE.outlineMaxLevel, HeadingLevel),
  script: many(PAGE.script, FileAt, 'scripts'),
  inFeed: optional(PAGE.inFeed, Bool),
  inSearch: optional(PAGE.inSearch, Bool),
  inSitemap: optional(PAGE.inSitemap, Bool),
}, hasHtml, isInOrder)

export const CollectionPage = Page.of(CollectionPageObject, PAGE.CollectionPage).with({
  collection: required(PAGE.collection, CollectionNamed),
})

/* A page of config.yml, whose type and format are fixed */
const ConfigPage = Page.without('format', 'template', 'type').partial()

/* The Atom feed: the latest pages of its collections. Unlike any other collection page, it can
   have several */
export const FeedPage = ConfigPage.of(FeedPageObject, PAGE.FeedPage).with({
  collection: many(PAGE.collection, PageCollectionNamed, 'collections'),
  url: optional(PAGE.url, FileAddress),
})

/* The only address that crawlers look for */
export const ROBOTS = '/robots.txt'

/* A crawler can't be in both, whatever the case of its name */
const isAllowedOrNot: Check = (name, value) => {
  const { allowedUserAgent, disallowedUserAgent } = entriesOf(value)
  const namesIn = (written: unknown) => list(written).filter((item) => typeof item === 'string')
  const disallowed = namesIn(disallowedUserAgent).map((item) => item.toLowerCase())
  return namesIn(allowedUserAgent).filter((item) => disallowed.includes(item.toLowerCase()))
    .map((item) => `${name}: ${item} is both an allowedUserAgent and a disallowedUserAgent`)
}

/* robots.txt: a page for crawlers, each by the name it goes by, or * for all those without
   rules of their own */
export const RobotsPage = ConfigPage.without('collection', 'pageSize').of(RobotsPageObject, PAGE.RobotsPage).with({
  allowedUserAgent: many(PAGE.allowedUserAgent, Text, 'allowedUserAgents'),
  disallowedUserAgent: many(PAGE.disallowedUserAgent, Text, 'disallowedUserAgents'),
  url: optional(PAGE.url, new Value<string>(oneOf(ROBOTS))),
}, isAllowedOrNot)

/* Defaults can have what any page has, which the class for them doesn't say */
export class DefaultsObject extends CollectionPageObject {
  get overrides() { return this.#defaults.overrides }
  get targetClasses() { return this.#defaults.targetClasses }
  get targetNodes() { return this.#defaults.targetNodes }

  get #defaults(): PageDefaultsObject {
    return new PageDefaultsObject(this as unknown as NamedNode, this.dataset, this.factory)
  }
}

const Defaults = Page.without('title', 'type', 'url').partial().of(DefaultsObject, SITE.PageDefaults).with({
  format: many(FILE.format, PageFormat, 'formats'),
})

const hasTarget: Check = (name, value) => {
  const { targetClass, targetNode } = entriesOf(value)
  return list(targetClass).length + list(targetNode).length > 0 ? [] : [`${name}: targetClass is missing, or targetNode`]
}

/* Even one that is left out */
const TargetPage = new Value<string>(PageAt.check, (url, writer) => [writer.as(PageObject, writer.address(url))])

/* Defaults for some pages: those of a type, by its name, or single ones, by their addresses.
   The targets are those of a shape in SHACL */
const Override = Defaults.with({
  targetClass: many(SHACL.targetClass, TargetType, 'targetClasses'),
  targetNode: many(SHACL.targetNode, TargetPage, 'targetNodes'),
}, hasTarget)

/* Overrides have no order, so two for the same target can't both set a property */
const overridesAgree: Check = (name, value) => {
  const set = list(entriesOf(value).override).map(entriesOf).flatMap(({ targetClass, targetNode, ...values }) =>
    [...new Set([...list(targetClass), ...list(targetNode)])].flatMap((target) => Object.keys(values).map((key) => `${key} for ${target}`)))
  return [...new Set(set.filter((one, index) => set.indexOf(one) !== index))].map((one) => `${name}: override sets ${one} more than once`)
}

/* What pages have when they don't set it */
export const PageDefaults = Defaults.with({
  override: many(SITE.override, nested(Override), 'overrides'),
}, overridesAgree)

/* The shape of a page that isn't of a type of the site's own */
export const pageShape = (type: string): Shape<any, any> => ({ CollectionPage, FeedPage, RobotsPage })[type] ?? Page
