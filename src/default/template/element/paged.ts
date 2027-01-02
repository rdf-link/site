/* The members of a collection page, which asset/js/page-list.ts splits into pages of its pageSize, if it has
   one. */
import type { CollectionPage, Page } from '../../../object/page/mod.ts'
import { attributes, html, type IHtmlValue } from '../../../utils/markup.ts'

export default function paged(members: IHtmlValue, page: Page): IHtmlValue {
  const { pageSize } = page as CollectionPage
  return pageSize ? html`<page-list${attributes({ 'page-size': pageSize })}>${members}</page-list>` : members
}
