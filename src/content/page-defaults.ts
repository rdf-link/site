/* What a page has when it doesn't set it, from pageDefaults in config.yml: the values for every
   page, then those of the overrides for its type, then those of the overrides for the page
   itself. Their order in the file doesn't matter, as it has none in RDF: two overrides for the
   same target can't both set a property. */
import { list } from '../utils/list.ts'
import type { IFrontMatter, IOverride, IPageData, IPageDefaults } from '../type/mod.ts'

/* The types that a page is of. The feed is a collection page too */
const typesOf = (type: string) => (type === 'FeedPage' ? [type, 'CollectionPage'] : [type])

const merged = (values: IFrontMatter[]): IFrontMatter => Object.assign({}, ...values)

/* A page that the site writes, with the defaults for what it doesn't set */
export const withDefaults = (page: IPageData, pageDefaults: IPageDefaults | null | undefined): IPageData =>
  ({ ...forAll(page, pageDefaults), ...forPage(page, pageDefaults), ...page })

/* A page that every site has. What a site says of that very page comes before the page's own
   properties, as the site has no front matter to set them in */
export const defaultPageWith = (page: IPageData, pageDefaults: IPageDefaults | null | undefined): IPageData =>
  ({ ...forAll(page, pageDefaults), ...page, ...forPage(page, pageDefaults) })

function forAll({ type }: IPageData, pageDefaults: IPageDefaults | null | undefined): IFrontMatter {
  const { override, ...values } = pageDefaults ?? {}
  return merged([values, ...list(override).filter(({ targetClass }) => typesOf(type).some((name) => list(targetClass).includes(name))).map(valuesOf)])
}

const forPage = ({ url }: IPageData, pageDefaults: IPageDefaults | null | undefined): IFrontMatter =>
  merged(list(pageDefaults?.override).filter(({ targetNode }) => list(targetNode).includes(url)).map(valuesOf))

/* Without what says which pages it is for */
export function valuesOf({ targetClass: _class, targetNode: _node, ...values }: IOverride): IFrontMatter {
  return values
}
