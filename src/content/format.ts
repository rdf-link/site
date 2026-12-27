/* The files that a page is published as: one for each of its formats, which a server that
   can negotiate chooses from. The feed and robots.txt have a fixed address, that of
   their only file. */
import { list } from '../utils/list.ts'
import type { IPageData } from '../type/mod.ts'

export const isFixed = ({ type }: Pick<IPageData, 'type'>) => type === 'FeedPage' || type === 'RobotsPage'

/* The address of the file of a page in a format, by its extension */
export const pageFileUrl = ({ url }: Pick<IPageData, 'url'>, extension: string) => `${url === '/' ? '/index' : url}.${extension}`

/* By extension: HTML first, which every other page has. Only a page with a Markdown file can
   have that */
export const formatsOf = (page: IPageData): string[] => (isFixed(page) ? list(page.format)
  : ['html', ...list(page.format).filter((extension) => extension !== 'html' && (extension !== 'md' || page.source !== undefined))])

export const hasFormat = (page: IPageData, extension: string) => formatsOf(page).includes(extension)

/* The addresses of its files */
export const filesOf = (page: IPageData): string[] =>
  (isFixed(page) ? [page.url] : formatsOf(page).map((extension) => pageFileUrl(page, extension)))
