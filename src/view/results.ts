/* The results of the query of a collection, which are RDF, as items of a list: the same objects, with the same
   templates, as the members of any other collection. For browsers, so nothing here needs Node.js. */
import { Page } from '../object/page/mod.ts'
import { Site } from '../object/site/mod.ts'
import { RDF, XSD } from '@rdf-link/vocabulary'
import { DataFactory, Parser, Store } from 'n3'
import memberItems from '../default/template/element/member-items.ts'
import { Types, type ITypeSource } from '../model/mod.ts'
import type { IPublication } from '../site/mod.ts'
import type { IOrder } from '../utils/order.ts'
import type { Markup } from '../utils/markup.ts'
import { RESOURCE, SITE } from '../vocabulary/mod.ts'
import { View, type ITemplate } from './view.ts'

const { literal, namedNode, quad } = DataFactory

/* What a site has for them: see build/query.ts */
export interface IResultsOf {
  /* The address of the site */
  url: string
  /* Those of the members of its queries, with what these are made of */
  sources: ITypeSource[]
  templates: Record<string, ITemplate>
}

export interface IResults {
  /* In Turtle, from the address */
  turtle: string
  from: string
  /* The type of the members, by name */
  type: string
  /* What they are in the order of, with the addresses of the properties */
  orderBy?: IOrder[] | undefined
  /* The page that shows them */
  page: { path: string, language: string }
}

export function resultItems({ sources, templates, url }: IResultsOf, { from, orderBy, page: { language, path }, turtle, type: name }: IResults): Markup[] {
  const types = new Types(sources)
  /* A text that can be in several languages is often in none, as plain text */
  const inLanguages = new Set(types.all.flatMap(({ properties }) => [...properties.values()].filter(({ datatype }) => datatype === 'LangString').map(({ path }) => path)))
  const data = new Store(new Parser({ baseIRI: from }).parse(turtle).map((one) => {
    const { object, predicate, subject } = one
    const isPlain = object.termType === 'Literal' && object.datatype.value === XSD.string && inLanguages.has(predicate.value)
    return quad(subject, predicate, isPlain ? literal(object.value, 'und') : object)
  }))
  const type = types.get(name)!
  const members = data.getSubjects(namedNode(RDF.type), namedNode(type.class), null).map((member) => types.object(new Page(member, data, DataFactory)))

  /* All that is there of the site itself: its address, and the language of the page */
  const site = namedNode(`${url}/#website`)
  const page = namedNode(url + path)
  data.addQuad(quad(site, namedNode(SITE.url), literal(url, namedNode(XSD.anyURI))))
  data.addQuad(quad(page, namedNode(RESOURCE.language), literal(language)))
  const publication = {
    site: new Site(site, data, DataFactory), types, templates, isFromElsewhere: true, unusedTemplates: new Set(), files: new Map(), leftOut: new Set(),
  } as unknown as IPublication
  const report = (problem: string) => { throw new Error(problem) }
  return memberItems(types.inOrder(members, type, orderBy), type, new View(new Page(page, data, DataFactory), publication, report))
}
