/* A list of tags, each linked to the articles with it, on the page at the
   address given: see component/page-tag-filter.ts. Without an address, they
   are not links. With the name of a filter, each is a value of it in search.
   Styled in tags.css. */
import { attributes, html } from '../../utils/markup.ts'
import type { SearchFilter } from '../../type/mod.ts'

export default function tags(names: string[], url: string | undefined, { filter }: { filter?: SearchFilter } = {}) {
  return names.length > 0 && html`<ul class="tags" aria-label="Tags">
    ${names.map((name) => html`<li${attributes({ 'data-pagefind-filter': filter })}>${url ? html`<a href="${url}?tag=${encodeURIComponent(name)}">${name}</a>` : html`<span>${name}</span>`}</li>`)}
  </ul>`
}
