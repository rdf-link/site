/* The site that templates get: the Site of @rdf-link/object, with ways to find what it has.
   Everything it says is in its RDF, and the things in it are objects of @rdf-link/object, or of
   the site's own types. Only what RDF has no place for is kept beside it: rendered Markdown,
   templates, and what search filters are called. */
import { Author, CollectionPage, FeedPage, Link, Page, PageSeries, RobotsPage, Collection, type PageContribution } from '@rdf-link/object/page'
import { Site } from '@rdf-link/object/site'
import { NS, PAGE } from '@rdf-link/vocabulary'
import type { TermWrapper } from '@rdfjs/wrapper'
import { DataFactory, type NamedNode } from 'n3'
import { SEARCH_FILTERS } from '../config/mod.ts'
import { BOOKMARKS_PAGE, SiteError } from '../content/mod.ts'
import { addresses, declaredClass, searchFiltersOf, type IDescription } from '../rdf/mod.ts'
import type { ISiteData, IType, ITypeTemplate, ObjectClass, SearchFilter } from '../type/mod.ts'
import { byDateIssued, byDateReferenced, byName, byTitle } from '../utils/order.ts'
import type { Markup } from '../utils/markup.ts'
import { localName } from '../utils/words.ts'
import { isSame } from '../utils/same.ts'

/* A type of the site's own, with its name */
export interface IOwnType extends IType {
  name: string
  Kind: ObjectClass
}

/* The classes of things of the page ontology, by their type. Any other is a Page */
const CLASSES: Record<string, new (...values: ConstructorParameters<typeof Page>) => TermWrapper> = {
  [PAGE.Author]: Author,
  [PAGE.CollectionPage]: CollectionPage,
  [PAGE.FeedPage]: FeedPage,
  [PAGE.Link]: Link,
  [PAGE.PageSeries]: PageSeries,
  [PAGE.RobotsPage]: RobotsPage,
}

export class Website extends Site {
  readonly #site: ISiteData
  readonly #addresses: ReturnType<typeof addresses>
  readonly #types: Map<string, IOwnType>
  /* What the site's files call each author, collection and series, and the place that shows it, by
     its full address */
  readonly #names: Map<string, { name: string, place: string | undefined }>
  /* By the address of the page, or the author */
  readonly #content = new Map<string, Markup>()

  constructor(site: ISiteData, { data }: Pick<IDescription, 'data'>) {
    const at = addresses(site)
    super(at.website, data, DataFactory)
    this.#site = site
    this.#addresses = at
    this.#names = new Map([
      ...Object.keys(site.authors).map((name) => [at.author(name), { name, place: at.authorPlace(name) }] as const),
      ...[...Object.keys(site.collections), ...Object.keys(site.series)].map((name) => [at.collection(name), { name, place: at.collectionPlace(name) }] as const),
    ])
    this.#types = new Map(Object.entries(site.types).map(([name, type]) => [type.class, { ...type, name, Kind: extended(name, type) }]))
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
    const term = thing as TermWrapper & NamedNode
    const types = [...new Page(term, this.dataset, this.factory).types]
    const Kind = types.map((type) => this.#types.get(type)?.Kind ?? CLASSES[type]).find(Boolean) ?? Page
    return new Kind(term, this.dataset, this.factory) as TermWrapper as Kind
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

  /* A collection, or a series, by its name */
  collection(name: string): Collection | undefined {
    if (!Object.hasOwn(this.#site.collections, name) && !Object.hasOwn(this.#site.series, name)) return undefined
    return new Collection(this.#addresses.collection(name), this.dataset, this.factory)
  }

  /* An author, by their name in data/author.yml */
  author(name: string): Author {
    return new Author(this.#addresses.author(name), this.dataset, this.factory)
  }

  /* The members of a collection, each an object of its class, in the order that lists have them:
     pages by date, newest first, and links by when they were referenced, authors and series by
     name, and the site's own data as it is written. A series has an order of its own */
  members<Kind extends TermWrapper = Page>(collection: Collection): Kind[] {
    const series = this.asSeries(collection)
    const members = [...series ? series.pages ?? [] : collection.members].map((member) => this.item<TermWrapper>(member))
    return (series ? members : sorted(this.memberTypeOf(collection), members, this.hasPages(collection))) as Kind[]
  }

  /* The class of the members of a collection. A series has none */
  memberTypeOf(collection: Collection): string | undefined {
    return [...collection.memberTypes][0]
  }

  /* Whether the members of a collection, or series, are pages of the site */
  hasPages(collection: Collection): boolean {
    const memberType = this.memberTypeOf(collection)
    if (!memberType) return this.asSeries(collection) !== undefined
    const own = this.#types.get(memberType)
    if (own) return own.subClassOf === 'Page'
    return memberType.startsWith(NS.PAGE.iri) && !Object.hasOwn(ORDERS, memberType)
  }

  /* The name of a collection, a series or an author, in the files that have them */
  nameOf({ value }: TermWrapper): string {
    return this.#names.get(value)?.name ?? localName(value)
  }

  /* The address of the page that shows a collection, or of the place of a series, or an author,
     on the page that lists them. Undefined without that page */
  placeOf({ value }: TermWrapper): string | undefined {
    return this.#names.get(value)?.place
  }

  /* A collection as the series that it is, which has its pages in order. Undefined for any other */
  asSeries(collection: Collection): PageSeries | undefined {
    return Object.hasOwn(this.#site.series, this.nameOf(collection)) ? new PageSeries(collection.value, this.dataset, this.factory) : undefined
  }

  /* Every series that a page is in, with the page's position in it, from 1 */
  seriesOf(page: Page): { series: PageSeries, position: number }[] {
    return [...page.series].sort(byTitle).map((series) => ({ series, position: (series.pages ?? []).findIndex((other) => isSame(other, page)) + 1 }))
  }

  /* The name of the type of a page, such as Article, or one of the site's own */
  typeOf(page: Page): string {
    return this.typeOfItem(page)?.name ?? localName([...page.types].find((type) => type.startsWith(NS.PAGE.iri)) ?? PAGE.Page)
  }

  /* The declared type of a thing, if it has one */
  typeOfItem(item: Page): IOwnType | undefined {
    return this.typeOfClass([...item.types].find((type) => this.#types.has(type)))
  }

  typeOfClass(address: string | undefined): IOwnType | undefined {
    return address ? this.#types.get(address) : undefined
  }

  /* The template that a page names, if it does. One for its type is in typeOfItem */
  templateOf({ template }: Page): ITypeTemplate | undefined {
    return template === undefined ? undefined : this.#site.templates[template]
  }

  /* The rendered Markdown of a page, or of what an author says of themselves */
  contentOf({ value }: TermWrapper): Markup | undefined {
    return this.#content.get(value)
  }

  setContent({ value }: TermWrapper, content: Markup): void {
    this.#content.set(value, content)
  }

  /* Each filter of the search window, in order, with what it is called: by the site, or else by default */
  get filters(): [SearchFilter, string][] {
    const { searchFilter } = this.#site.config
    const labels = typeof searchFilter === 'object' && searchFilter && !Array.isArray(searchFilter) ? searchFilter : {}
    return (searchFiltersOf(searchFilter) as SearchFilter[]).map((name) => [name, labels[name] || SEARCH_FILTERS[name]])
  }
}

/* How the members that aren't pages are sorted, by their class */
const ORDERS: Record<string, (members: TermWrapper[]) => TermWrapper[]> = {
  [PAGE.Author]: (members) => (members as Author[]).sort(byName),
  [PAGE.Link]: (members) => (members as Link[]).sort(byDateReferenced),
  [PAGE.PageSeries]: (members) => (members as PageSeries[]).sort(byTitle),
}

function sorted(memberType: string | undefined, members: TermWrapper[], isPages: boolean): TermWrapper[] {
  if (isPages) return (members as Page[]).sort(byDateIssued)
  return ORDERS[memberType ?? '']?.(members) ?? members
}

/* The class of the objects of a type, with what the site's own file adds to it */
function extended(name: string, type: IType): ObjectClass {
  const Declared = declaredClass(type)
  const Kind = type.object ? type.object(Declared) : Declared
  if (typeof Kind !== 'function' || (Kind !== Declared && !(Kind.prototype instanceof Declared))) throw new SiteError(`The object of the type ${name} must be a class that extends the one it is given`)
  return Kind
}
