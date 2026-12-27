import type { Page } from '@rdf-link/object/page'
import type { IHtmlValue } from './i_html_value.ts'
import type { Website } from '../object/website.ts'
import type time from '../template/element/time.ts'
import type { html, join, optional, raw } from '../utils/markup.ts'
import type { formatDate, formatDay } from '../utils/date.ts'

/* What a property's values are, which says how they are checked and shown: a
   datatype for literals, or the class of the things they refer to */
export type Datatype = 'Boolean' | 'Date' | 'File' | 'Integer' | 'Markdown' | 'Number' | 'Text' | 'Url'
export type ValueClass = 'Page'

/* A property of a type, as declared. The address of each key, in SHACL, is in
   shape/property-shape.ts, and those of a type are in shape/node-shape.ts. It has either a datatype or a class */
export type IPropertyEntry = IPropertyBase & (
  | { datatype: Datatype, class?: null }
  | { class: ValueClass, datatype?: null }
)

interface IPropertyBase {
  /* Its full address, such as https://schema.org/startDate */
  path: string
  /* The fewest values it can have: none, by default */
  minCount?: number | null
  /* The most: any number, by default. Several are written as a list, and one as it
     is, which is all that a property with a maxCount of 1 takes */
  maxCount?: number | null
  /* What it is called: by default, its name in words, such as start date. Shown
     with a capital letter */
  label?: string | null
}

/* A property of a type that every site has. The keys that a site's own types can't
   have are named after the terms of SHACL too, but for message, which completes
   "must be". One with a pattern, or a minimum or maximum, needs a message */
export interface IDefaultPropertyEntry extends Omit<IPropertyBase, 'path'> {
  path?: string
  /* Instead of a path, for what refers to the thing with that property. It is
     worked out, so it can't be written */
  inversePath?: string
  /* A LangString is text in a language: that of its page, unless it says */
  datatype?: Datatype | 'LangString'
  /* With one value at most for each language, written alone, or by language */
  uniqueLang?: boolean
  /* What its values refer to. A Link is a page of the site, by its address, or an
     entry of data/link.yml, by its name or address */
  class?: 'Author' | 'Collection' | 'Link' | 'Page'
  /* The type of the things written as its values, rather than referred to */
  node?: string
  /* The properties of the things written as its values, when no type has them.
     With a datatype, a value can also be a literal */
  property?: Record<string, IDefaultPropertyEntry>
  in?: readonly string[]
  pattern?: string
  minInclusive?: number
  maxInclusive?: number
  message?: string
}

/* A type that every site has, as declared in shape */
export interface IDefaultTypeEntry extends Omit<ITypeEntry, 'property' | 'subClassOf'> {
  /* The feed is a collection page */
  subClassOf?: 'CollectionPage' | 'Page' | null
  property?: Record<string, IDefaultPropertyEntry> | null
}

/* A type of data, or of page, as declared in a file with its name: in shape, those
   that every site has, and in a site's type folder, its own */
export interface ITypeEntry {
  /* Its full address, such as https://schema.org/Event */
  class: string
  /* For a type of page, which has all that Page has, and what it declares */
  subClassOf?: 'Page' | null
  /* By name, in the order they show. A site's own types of data have a title,
     description and url without them */
  property?: Record<string, IPropertyEntry> | null
}

/* The class of the objects of a type, which has what a page has, and a property for each
   that the type declares */
export type ObjectClass = new (...values: ConstructorParameters<typeof Page>) => Page & Record<string, unknown>

/* The default export of a file of a site's object folder: from the class of a type, one with
   more, such as what can be worked out from its properties */
export type IObjectExtension = (Declared: ObjectClass) => ObjectClass

/* A type of the site's own, with the class of its objects, and the site's template for it, if
   it has one */
export interface IType extends ITypeEntry {
  object?: IObjectExtension
  template?: ITypeTemplate
}

/* What a site's template gets to write HTML with, as the site's files needn't
   import this package's */
export interface ITemplateTools {
  site: Website
  /* The page that is rendered */
  page: Page
  /* The rendered Markdown of the page */
  content: IHtmlValue
  formatDate: typeof formatDate
  formatDay: typeof formatDay
  html: typeof html
  join: typeof join
  /* The members of a collection, or series, as {{ list article limit=5 }} shows them in Markdown */
  list: (name: string, limit?: number) => IHtmlValue
  optional: typeof optional
  raw: typeof raw
  renderMarkdown: (text: string) => string
  /* A text in the language of the page that is rendered, or else the closest: that of a title
     or a description, which can be in several */
  text: (texts: Map<string, string>) => string | undefined
  time: typeof time
}

/* The default export of a site's template: for what a list shows of a thing, or
   for the content of a page. Its object has the properties that its type declares */
export type ITypeTemplate = (item: Page & Record<string, any>, tools: ITemplateTools) => IHtmlValue
