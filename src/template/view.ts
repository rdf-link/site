/* What a template gets besides the thing that it shows: the page that is rendered, the site, and
   what it needs to write HTML with, as a site's files needn't import this package's. Its
   functions can be taken out of it, as in ({ title }, { html, text }) => ... */
import type { Author, Collection, Page } from '@rdf-link/object/page'
import type { Website } from '../site/mod.ts'
import { formatDate, formatDay } from '../utils/date.ts'
import { textIn } from '../utils/language.ts'
import { renderMarkdown } from '../utils/markdown.ts'
import { html, join, optional, raw, type IHtmlValue, type Markup } from '../utils/markup.ts'
import { linkOf } from './element/link.ts'
import list from './element/list.ts'
import time from './element/time.ts'

/* The default export of a site's template: for what a list shows of a thing, or for the
   content of a page. Its object has the properties that its type declares */
export type ITypeTemplate = (item: Page & Record<string, any>, view: View) => IHtmlValue

export class View {
  readonly site: Website
  readonly page: Page
  /* Null while it is rendered, as what it lists can't show it */
  #content: Markup | null | undefined

  constructor(site: Website, page: Page) {
    this.site = site
    this.page = page
  }

  readonly formatDate = formatDate
  readonly formatDay = formatDay
  readonly html = html
  readonly join = join
  readonly optional = optional
  readonly raw = raw
  readonly renderMarkdown = (text: string): string => renderMarkdown(text)
  readonly time = time

  /* A text in the language of the page that is rendered, or else the closest: that of a title
     or a description, which can be in several */
  readonly text = (texts: Iterable<[string, string]>): string | undefined => textIn(texts, this.page.languageTag)

  readonly link = (thing: Author | Collection | Page): IHtmlValue => linkOf(thing, this)

  /* The members of a collection, or series, as {{ list article limit=5 }} shows them in Markdown */
  readonly list = (name: string, limit?: number): IHtmlValue => {
    if (!this.site.collection(name)) throw new Error(`A template lists ${name}, which is not a collection, or a series, of this site`)
    return list({ name, limit }, this)
  }

  /* The rendered Markdown of the page */
  get content(): Markup | undefined {
    if (this.#content === undefined) {
      this.#content = null
      const markdown = this.site.markdownOf(this.page)
      /* As it can show collections, which are checked to be there */
      this.#content = markdown === undefined ? undefined : raw(renderMarkdown(markdown, (reference) => String(list(reference, this) ?? '')))
    }
    return this.#content ?? undefined
  }

  /* What a template of the site's own gives */
  own(template: unknown, item: Page = this.page): Markup {
    return html`${(template as ITypeTemplate)(item, this)}`
  }
}
