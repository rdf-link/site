/* The configuration that every site starts from, in config.yml, and that of a site,
   with the defaults that it doesn't replace. The filters that search can have are in
   search-filter.yml, and the formats of files in format.yml. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import { list } from '../utils/list.ts'
import type { IConfig, IFormat, IFrontMatter, IUserAgents, SearchFilter } from '../type/mod.ts'

/* A page that is set in the configuration, which always has an address */
type ConfigPage = IFrontMatter & { url: string }

interface IConfigPages {
  feed: ConfigPage
  notFoundPage: ConfigPage & { type: string }
  robots: ConfigPage & IUserAgents
}

export type IDefaultConfig = Omit<IConfig, 'url' | 'favicon' | keyof IConfigPages> & IConfigPages & { favicon: string }

/* A site can do without a feed and robots.txt, but not without a page for missing
   addresses */
export type IFullConfig = Omit<IConfig, keyof IConfigPages> & {
  feed: ConfigPage | null
  notFoundPage: IConfigPages['notFoundPage']
  robots: IConfigPages['robots'] | null
}

const readYaml = (file: string) => parse(readFileSync(path.join(import.meta.dirname, file), 'utf8'))

export const CONFIG: IDefaultConfig = readYaml('config.yml')

/* What each filter is called, by name */
export const SEARCH_FILTERS: Record<SearchFilter, string> = readYaml('search-filter.yml')

/* By name, such as Turtle */
export const FORMATS: Record<string, IFormat> = readYaml('format.yml')

const BY_EXTENSION = new Map(Object.values(FORMATS).flatMap((format) => list(format.extension).map((extension) => [extension, format] as const)))

/* The format of the file at an address, or with a name, such as /icon/logo.svg#root */
export function formatOf(address: string): IFormat | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(address.replace(/[?#].*$/, ''))?.[1]
  return extension ? BY_EXTENSION.get(extension.toLowerCase()) : undefined
}

/* The site's own properties, over the defaults */
export function configWith(own: IConfig): IFullConfig {
  return {
    ...CONFIG,
    ...own,
    feed: own.feed === null ? null : pageWith(CONFIG.feed, own.feed),
    notFoundPage: pageWith(CONFIG.notFoundPage, own.notFoundPage),
    robots: own.robots === null ? null : pageWith(CONFIG.robots, own.robots),
  }
}

/* Its type and address can't be left empty */
function pageWith<Page extends ConfigPage>(defaults: Page, own: IFrontMatter | null | undefined): Page {
  const { type, url, ...others } = own ?? {}
  return { ...defaults, ...others, ...(type && { type }), ...(url && { url }) }
}
