import type { IEntry } from './i_collection.ts'
import type { IHtmlValue } from './i_html_value.ts'
import type { IPage } from './i_page.ts'
import type { ISite } from './i_site.ts'
import type { html, join, optional, raw } from '../utils/markup.ts'
import type { formatDate, formatDay } from '../utils/date.ts'

/* What a property's values are, which says how they are checked and shown: a
   datatype for literals, or the class of the things they refer to */
export type Datatype = 'Boolean' | 'Date' | 'File' | 'Markdown' | 'Number' | 'Text' | 'Url'
export type ValueClass = 'Page'

/* A property of a type, as declared: path, datatype and class are named after the
   terms of SHACL. It has either a datatype or a class */
export type IPropertyEntry = IPropertyBase & (
  | { datatype: Datatype, class?: null }
  | { class: ValueClass, datatype?: null }
)

interface IPropertyBase {
  /* Its full address, such as https://schema.org/startDate */
  path: string
  required?: boolean | null
  /* Whether it can have several values, as a list */
  multiple?: boolean | null
  /* What it is called: by default, its name in words, such as start date. Shown
     with a capital letter */
  label?: string | null
}

/* A type of data, or of page, as declared in a file with its name: in data, those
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

/* A type, with the site's template for it, if it has one */
export interface IType extends ITypeEntry {
  template?: ITypeTemplate
}

/* What a site's template gets to write HTML with, as the site's files can't
   import this package's */
export interface ITemplateTools {
  site: ISite
  page: IPage
  formatDate: typeof formatDate
  formatDay: typeof formatDay
  html: typeof html
  join: typeof join
  optional: typeof optional
  raw: typeof raw
  renderMarkdown: (text: string) => string
  time: (date: string, format: (date: string) => string) => IHtmlValue
}

/* The default export of a site's template: for what a list shows of an entry, or
   for the content of a page, with its rendered Markdown as its content */
export type ITypeTemplate = (item: IEntry | IPage, tools: ITemplateTools) => IHtmlValue
