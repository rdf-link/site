/* Writes to the RDF of a page, with the objects of @rdf-link/object, and finds the rest of the
   site for what refers to it. */
import { File, Format } from '@rdf-link/object/file'
import { Author, Collection, Page } from '@rdf-link/object/page'
import { FILE, PAGE, RDF } from '@rdf-link/vocabulary'
import { DataFactory, type Quad_Subject, type Store, type Term } from 'n3'
import type { ISiteData } from '../read/mod.ts'
import { formatOf, type IWriter, type ObjectOf, type Shape } from '../shape/mod.ts'
import type { addresses } from './address.ts'

const { blankNode, namedNode } = DataFactory

/* What the writers of a site share */
export interface IContext {
  site: ISiteData
  at: ReturnType<typeof addresses>
  /* By address, those that are published */
  pages: ReadonlyMap<string, unknown>
  /* The names of the links that something refers to, which are found as they are written */
  usedLinks: Set<string>
}

export class Writer implements IWriter {
  readonly language: string
  readonly #data: Store
  readonly #context: IContext

  /* The language is that of the page, for the texts that don't say theirs */
  constructor(data: Store, language: string, context: IContext) {
    this.#data = data
    this.language = language
    this.#context = context
  }

  /* A term, as an object that writes its properties here */
  as<Thing>(Kind: ObjectOf<Thing>, term: string | Term): Thing {
    return new Kind(typeof term === 'string' ? namedNode(term) : term, this.#data, DataFactory)
  }

  add(subject: string | Term, predicate: string, object: string): void {
    this.#data.addQuad((typeof subject === 'string' ? namedNode(subject) : subject) as Quad_Subject, namedNode(predicate), namedNode(object))
  }

  /* A thing of a shape, with its class, unless it is of others, and what is written of it */
  describe<Thing>(shape: Shape<Thing, any>, term: string | Term, values: object, types: Iterable<string> = [shape.class]): Thing {
    for (const type of types) this.add(term, RDF.type, type)
    const object = this.as(shape.Object, term)
    shape.write(object, values, this)
    return object
  }

  create<Thing>(shape: Shape<Thing, any>, values: object, types?: Iterable<string>): Thing {
    return this.describe(shape, blankNode(), values, types)
  }

  address(url: string): string {
    return this.#context.at.of(url)
  }

  author(name: string): Author {
    return this.as(Author, this.#context.at.author(name))
  }

  /* The feed's default is articles, even on a site without that collection */
  collection(name: string): Collection[] {
    const { at, site } = this.#context
    return Object.hasOwn(site.collections, name) || Object.hasOwn(site.series, name) ? [this.as(Collection, at.collection(name))] : []
  }

  page(url: string): Page[] {
    return this.#context.site.unpublished.some((page) => page.url === url) ? [] : [this.as(Page, this.address(url))]
  }

  /* A link to a page of the site says no more than that page */
  referred(name: string): string[] {
    const { pages, site } = this.#context
    const url = site.links[name]?.url ?? name
    return pages.has(url) ? [this.address(url)] : this.#link(name)
  }

  navigated(name: string): string[] {
    const found = this.#link(name)
    return found.length > 0 ? found : this.referred(name)
  }

  /* By its name or address. None for one to a page that is left out */
  #link(name: string): string[] {
    const { at, site: { links }, usedLinks } = this.#context
    const found = Object.hasOwn(links, name) ? name : Object.keys(links).find((key) => links[key]!.url === name)
    if (!found) return []
    usedLinks.add(found)
    return [at.link(found)]
  }

  /* That of a page, or of the members of a collection */
  typeClass(name: string): string {
    return this.#context.site.types[name]?.class ?? (/^https?:/.test(name) ? name : PAGE[name as 'Page'])
  }

  format(extension: string): Format {
    return this.as(Format, FILE[formatOf(`.${extension}`)!.name as 'Html'])
  }

  /* As a whole, rather than the part of it that an icon shows */
  file(url: string): File {
    return this.as(File, this.address(url.replace(/#.*$/, '')))
  }

  describedFile(url: string): File {
    const described = this.file(url)
    const format = formatOf(url)
    this.add(described.value, RDF.type, FILE.File)
    described.url = url.replace(/#.*$/, '')
    if (format) described.format = this.as(Format, FILE[format.name as 'Html'])
    return described
  }
}
