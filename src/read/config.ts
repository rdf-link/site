/* The configuration that every site starts from, in default/config.yml, and that of a site, with
   the defaults that it doesn't replace. What the filters of search are called is in
   default/search-filter.yml. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import type { IConfig, IFullConfig } from './data.ts'

const readYaml = (file: string) => parse(readFileSync(path.join(import.meta.dirname, 'default', file), 'utf8'))

/* All but the address of the site */
export const CONFIG: IFullConfig & { [Name in 'feed' | 'robots' | 'favicon']: NonNullable<IFullConfig[Name]> } = readYaml('config.yml')

/* By name */
const SEARCH_FILTERS: Record<string, string> = readYaml('search-filter.yml')

/* The site's own properties, over the defaults */
export function configWith(own: IConfig): IFullConfig {
  return {
    ...CONFIG,
    ...own,
    feed: own.feed === null ? null : pageWith(CONFIG.feed, own.feed),
    robots: own.robots === null ? null : pageWith(CONFIG.robots, own.robots),
  }
}

/* Its address can't be left empty */
function pageWith<Page extends { url: string }>(defaults: Page, own: object | undefined): Page {
  const page = { ...defaults, ...own }
  return { ...page, url: page.url || defaults.url }
}

/* Each filter of the search window, in order, with what it is called: by the site, or else by default */
export const filtersOf = ({ searchFilter }: Pick<IConfig, 'searchFilter'>): [string, string][] =>
  [searchFilter ?? []].flat().flatMap((filter) => (typeof filter === 'string' ? [{ name: filter, label: null }] : Object.entries(filter).map(([name, label]) => ({ name, label }))))
    .map(({ name, label }) => [name, label || SEARCH_FILTERS[name]!])
