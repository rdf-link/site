/* A list of tags, each linked to the articles with it, on the page at the
   address given: see asset/js/page-list.ts. Without an address, they
   are not links. With the name of a filter, each is a value of it in search.
   Styled in tags.css. */
import { attributes, html } from '../../../utils/markup.ts'
import { anchor } from '../../../view/mod.ts'

export default function tags(names: string[], url: string | undefined, { filter }: { filter?: string } = {}) {
  return names.length > 0 && html`<ul class="tags" aria-label="Tags">
    ${names.map((name) => html`<li${attributes({ 'data-pagefind-filter': filter })}>${url ? anchor(name, `${url}?tag=${encodeURIComponent(name)}`) : html`<span>${name}</span>`}</li>`)}
  </ul>`
}
