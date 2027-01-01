/* What a template gets besides the thing that it shows: the page that is rendered, the site, and
   what it needs to write HTML with, as a site's files needn't import this package's. Its
   functions can be taken out of it, as in ({ title }, { html, text }) => ... */
import type { Page } from '@rdf-link/object/page'
import type { Site } from '@rdf-link/object/site'
import type { Types } from '../model/mod.ts'
import { linkedBy, type IPublication } from '../site/mod.ts'
import { formatDate, formatDay } from '../utils/date.ts'
import { splitFrontMatter } from '../utils/front-matter.ts'
import { textIn } from '../utils/language.ts'
import { renderMarkdown, type IOptions } from '../utils/markdown.ts'
import { html, join, optional, raw, type IHtmlValue, type Markup } from '../utils/markup.ts'
import { suggestion } from '../utils/suggestion.ts'
import { pageUrl } from '../utils/url.ts'
import link, { linkTo, type ILinkOptions, type Linked } from './link.ts'
import time from './time.ts'

/* What every template is, those of this package and the default exports of a site's template folder: a
   function that gives what to show of a thing, such as a page, or something of the site's own data.
   That has the properties that its type declares. The options are those that Markdown
   includes it with, as in {{ list article limit=5 }} */
export type ITemplate = (item: Page & Record<string, any>, view: View, options: IOptions) => IHtmlValue

export class View {
  readonly site: Site
  readonly page: Page
  /* The classes of the site's things, which have the members of its collections as objects of theirs */
  readonly types: Types
  readonly publication: IPublication
  /* Says what is wrong with the page, or the data that it shows, for the build to stop with
     everything that is */
  readonly report: (problem: string, isOfData?: boolean) => undefined
  /* Null while it is rendered, as what it includes can't show it */
  #content: Markup | null | undefined

  constructor(page: Page, publication: IPublication, report: View['report']) {
    this.page = page
    this.site = publication.site
    this.types = publication.types
    this.publication = publication
    this.report = report
  }

  readonly formatDate = formatDate
  readonly formatDay = formatDay
  readonly html = html
  readonly join = join
  readonly optional = optional
  readonly raw = raw
  readonly time = time

  /* A text in the language of the page that is rendered, or else the closest: that of a title
     or a description, which can be in several */
  readonly text = (texts: Iterable<[string, string]>): string | undefined => textIn(texts, this.page.languageTag)

  /* To a page, a reference, an author, a collection, a series, or something of the site's own data, with
     its title, or the text, or icon, that the options say */
  readonly link = (thing: Linked, options?: ILinkOptions): IHtmlValue => link(thing, this, options)

  /* Its links can name references, or pages, of the site */
  readonly renderMarkdown = (text: string): string => (this.publication.isFromElsewhere ? renderMarkdown(text, { isTrusted: false }) : renderMarkdown(text, { refer: (name, written) => this.#refer(name, written, true) }))

  /* What a template gives, by its name */
  readonly render = (name: string, item: Page = this.page, options: IOptions = {}): IHtmlValue => {
    const { templates, unusedTemplates } = this.publication
    unusedTemplates.delete(name)
    if (Object.hasOwn(templates, name)) return templates[name]!(item, this, options)
    this.report(`names the template ${name}, which is not one of ${Object.keys(templates).sort().join(', ')}${suggestion(name, Object.keys(templates))}`)
    return undefined
  }

  /* The members of a collection, or of a series */
  readonly list = (of: string, limit?: number): IHtmlValue => this.render('list', this.page, { of, limit: limit?.toString() })

  /* The rendered Markdown of the page */
  get content(): Markup | undefined {
    if (this.#content === undefined) {
      this.#content = null
      const text = this.publication.files.get(this.page.value)?.text
      const include = (name: string, options: IOptions) => String(html`${this.render(name, this.page, options)}`)
      this.#content = text === undefined ? undefined : raw(renderMarkdown(splitFrontMatter(text).body, { include, refer: this.#refer }))
    }
    return this.#content ?? undefined
  }

  /* What [text][name] leads to in Markdown. Nothing for a page that is left out, whose text shows alone */
  readonly #refer = (name: string, written: string, isOfData = false) => {
    const to = linkedBy(name, this.site)
    if (!to) {
      if (!this.publication.leftOut.has(name) && !this.publication.leftOut.has(pageUrl(name))) this.report(`${written} names ${name}, which is not a page of this site, or link: and the name of a reference`, isOfData)
      return undefined
    }
    const { title, url } = linkTo(to, this)
    return url === undefined ? undefined : { title, url }
  }
}
