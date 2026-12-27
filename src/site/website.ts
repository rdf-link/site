/* The site that templates get: the Site of @rdf-link/object, with ways to find what it has.
   Everything it says is in its RDF, and the things in it are objects of @rdf-link/object, or of
   the site's own types. Only what RDF has no place for comes from its files: Markdown,
   templates, and what search filters are called. */
import { Author, Collection, Page, PageSeries, type PageContribution } from '@rdf-link/object/page'
import { Site } from '@rdf-link/object/site'
import { NS, PAGE } from '@rdf-link/vocabulary'
import type { TermWrapper } from '@rdfjs/wrapper'
import { DataFactory, type NamedNode, type Store } from 'n3'
import { BOOKMARKS_PAGE, filtersOf, type ISiteData } from '../read/mod.ts'
import { addresses } from '../rdf/mod.ts'
import { ENTRIES, MEMBER_KINDS, PAGES, SHAPES, type IMemberKind, type OwnType } from '../shape/mod.ts'
import { byDateIssued, byTitle } from '../utils/order.ts'
import { isSame } from '../utils/same.ts'
import { localName } from '../utils/words.ts'

/* By class, for what every site has */
const OBJECTS = new Map<string, new (...values: any[]) => TermWrapper>(Object.values(SHAPES).map((shape) => [shape.class, shape.Object]))
const KINDS = new Map<string, IMemberKind>(MEMBER_KINDS.map((kind) => [PAGE[kind.type as 'Page'], kind]))

export class Website extends Site {
  readonly #site: ISiteData
  readonly #addresses: ReturnType<typeof addresses>
  /* By class */
  readonly #types: Map<string, OwnType>
  /* What the site's files call each author, collection and series, with the place that shows it and
     its Markdown, by its full address */
  readonly #named: Map<string, { name: string, place: string | undefined, markdown?: string | null | undefined }>

  constructor(site: ISiteData, data: Store) {
    const at = addresses(site)
    super(at.website, data, DataFactory)
    this.#site = site
    this.#addresses = at
    this.#named = new Map([
      ...Object.entries(site.authors).map(([name, { authorBio }]) => [at.author(name), { name, place: at.authorPlace(name), markdown: authorBio }] as const),
      ...Object.keys({ ...site.collections, ...site.series }).map((name) => [at.collection(name), { name, place: at.collectionPlace(name) }] as const),
    ])
    this.#types = new Map(Object.values(site.types).map((type) => [type.class, type]))
  }

  /* The full address of one on the site, such as /articles */
  absolute(url: string): string {
    return this.#addresses.of(url)
  }

  /* The other way around: one on another site stays as it is */
  local(address: string): string {
    return address.startsWith(`${this.url}/`) ? address.slice(this.url.length) : address
  }

  /* The object of a thing, of the class of its type */
  item<Kind extends TermWrapper = Page>(thing: TermWrapper): Kind {
    /* An object is the term that it wraps, which its own type doesn't say */
    const page = new Page(thing as TermWrapper & NamedNode, this.dataset, this.factory)
    const found = this.typeOfItem(page)?.shape.Object ?? [...page.types].map((type) => OBJECTS.get(type)).find(Boolean) ?? Page
    return new found(page, this.dataset, this.factory) as TermWrapper as Kind
  }

  /* The page at an address, such as /articles, unless it is left out */
  page<Kind extends Page = Page>(url: string): Kind | undefined {
    return this.#site.pages.some((page) => page.url === url) ? this.item<Kind>(new Page(this.absolute(url), this.dataset, this.factory)) : undefined
  }

  /* The pages of type Article, newest first, then those without a date */
  get articles(): Page[] {
    return [...this.pages].filter((page) => page.types.has(PAGE.Article)).sort(byDateIssued)
  }

  /* The pages that an author wrote, and those that they contributed to, each newest first. Not those
     that only serve the site, which can have a default author */
  pagesBy(author: Author): { written: Page[], contributed: { page: Page, contributions: PageContribution[] }[] } {
    const pages = [...this.pages].filter(({ url }) => url !== BOOKMARKS_PAGE.url).sort(byDateIssued)
    const isAuthor = (other: Author) => isSame(other, author)
    return {
      written: pages.filter((page) => [...page.authors].some(isAuthor)),
      contributed: pages.map((page) => ({ page, contributions: [...page.contributions].filter((contribution) => isAuthor(contribution.author)) }))
        .filter(({ contributions }) => contributions.length > 0),
    }
  }

  /* An author, by their name in data/author.yml */
  author(name: string): Author {
    return new Author(this.#addresses.author(name), this.dataset, this.factory)
  }

  /* A collection, or a series, by its name */
  collection(name: string): Collection | undefined {
    if (!Object.hasOwn(this.#site.collections, name) && !Object.hasOwn(this.#site.series, name)) return undefined
    return new Collection(this.#addresses.collection(name), this.dataset, this.factory)
  }

  /* A collection as the series that it is, which has its pages in order. Undefined for any other */
  asSeries(collection: Collection): PageSeries | undefined {
    return Object.hasOwn(this.#site.series, this.nameOf(collection)) ? new PageSeries(collection.value, this.dataset, this.factory) : undefined
  }

  /* The members of a collection, each an object of its class, in the order that lists have them:
     pages by date, newest first, and links by when they were referenced, authors and series by
     name, and the site's own data as it is written. A series has an order of its own */
  members<Kind extends TermWrapper = Page>(collection: Collection): Kind[] {
    const series = this.asSeries(collection)
    const members = [...series ? series.pages ?? [] : collection.members].map((member) => this.item<Kind>(member))
    return series ? members : members.sort(this.kindOf(collection).compare)
  }

  /* What the members of a collection, or a series, are */
  kindOf(collection: Collection): IMemberKind {
    const [memberType] = collection.memberTypes
    /* A series has none */
    if (!memberType) return PAGES
    const own = this.#types.get(memberType)
    if (own) return own.isPage ? PAGES : ENTRIES
    return KINDS.get(memberType) ?? (memberType.startsWith(NS.PAGE.iri) ? PAGES : ENTRIES)
  }

  /* The type of the site's own that the members of a collection are of */
  memberTypeOf(collection: Collection): OwnType | undefined {
    return [...collection.memberTypes].map((type) => this.#types.get(type)).find(Boolean)
  }

  /* The name of a collection, a series or an author, in the files that have them */
  nameOf({ value }: TermWrapper): string {
    return this.#named.get(value)?.name ?? localName(value)
  }

  /* The address of the page that shows a collection, or of the place of a series, or an author,
     on the page that lists them. Undefined without that page */
  placeOf({ value }: TermWrapper): string | undefined {
    return this.#named.get(value)?.place
  }

  /* Every series that a page is in, with the page's position in it, from 1 */
  seriesOf(page: Page): { series: PageSeries, position: number }[] {
    return [...page.series].sort(byTitle).map((series) => ({ series, position: (series.pages ?? []).findIndex((other) => isSame(other, page)) + 1 }))
  }

  /* The name of the type of a page, such as Article, or one of the site's own */
  typeOf(page: Page): string {
    return this.typeOfItem(page)?.name ?? localName([...page.types].find((type) => type.startsWith(NS.PAGE.iri)) ?? PAGE.Page)
  }

  /* The type of the site's own that a thing is of */
  typeOfItem(item: Page): OwnType | undefined {
    return [...item.types].map((type) => this.#types.get(type)).find(Boolean)
  }

  /* What a file of the site's template folder exports, by its name */
  template(name: string | undefined): unknown {
    return name !== undefined && Object.hasOwn(this.#site.templates, name) ? this.#site.templates[name] : undefined
  }

  /* The Markdown of a page, or of what an author says of themselves */
  markdownOf({ value }: TermWrapper): string | undefined {
    return this.#named.get(value)?.markdown ?? this.#site.pages.find(({ url }) => this.absolute(url) === value)?.body
  }

  /* Each filter of the search window, in order, with what it is called */
  get filters(): [string, string][] {
    return filtersOf(this.#site.config)
  }
}
