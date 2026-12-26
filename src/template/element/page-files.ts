/* The files that a page is published as: one for each of its formats, which a server that
   can negotiate chooses from. The feed and robots.txt have a fixed address, that of
   their only file. */
import { formatOf } from '../../config/mod.ts'
import { list } from '../../utils/list.ts'
import type { IFile, IPage, ISite } from '../../type/mod.ts'

/* The address of the file of a page in a format, by its extension */
export const pageFileUrl = ({ url }: IPage, extension: string) => `${url === '/' ? '/index' : url}.${extension}`

export const isFixed = (site: ISite, page: IPage) => page === site.feed || page === site.robots

/* By extension: HTML first, which every page has. Only a page with a Markdown file can have
   that */
const formatsOf = (page: IPage) =>
  ['html', ...list(page.format).filter((extension) => extension !== 'html' && (extension !== 'md' || page.source !== undefined))]

export const hasFormat = (page: IPage, extension: string) => formatsOf(page).includes(extension)

export default function pageFiles(site: ISite, page: IPage): IFile[] {
  const urls = isFixed(site, page) ? [page.url] : formatsOf(page).map((extension) => pageFileUrl(page, extension))
  return urls.map((url) => ({ url, format: formatOf(url) }))
}
