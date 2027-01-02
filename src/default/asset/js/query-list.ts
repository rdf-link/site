/* <query-list>: the members of a collection that come from a SPARQL query, as a web component. It sends the
   query to its endpoint, then shows each result with the template of its type, as the build does for any
   other collection: see view/results.ts.

   The page can have the values of parameters in its address, as in /search?place=Leith: those that are null,
   which a form then asks the reader for. The query waits for all of them.

   Configured by its attributes:

   endpoint   The address of the SPARQL endpoint, which has to allow requests from other sites
   query      A CONSTRUCT query
   parameter  The values of its parameters, by name, as JSON
   type       The type of its members, by name
   plural     What several of them are called: results by default
   order-by   What they are in the order of, as JSON: a list of the address of each property, and whether it is
              descending. As they come, by default
   limit      The most to show: all by default
   page-size  How many show at a time, with <page-list>: all by default

   What shows is written as text, by templates, and in the page rather than a shadow root, for the page's
   styles, so this is an element without Lit. */
import results from 'site:results'
import { attributes, html, type IHtmlValue } from '../../../utils/markup.ts'
import { withParameters, type ParameterValue } from '../../../utils/sparql.ts'
import { capitalised, inWords } from '../../../utils/words.ts'
import { resultItems } from '../../../view/results.ts'

/* Without what a link, or an image, from elsewhere could run */
function withoutScripts(markup: IHtmlValue): DocumentFragment {
  const template = document.createElement('template')
  template.innerHTML = String(html`${markup}`)
  for (const element of template.content.querySelectorAll('*')) {
    for (const name of ['href', 'src', 'action', 'formaction', 'xlink:href']) {
      const address = element.getAttribute(name)
      if (address !== null && !/^(https?|mailto|tel):$/.test(protocolOf(address))) element.removeAttribute(name)
    }
  }
  return template.content
}

function protocolOf(address: string): string {
  try {
    return new URL(address, document.baseURI).protocol
  } catch {
    return ''
  }
}

export class QueryList extends HTMLElement {
  #isStarted = false

  connectedCallback() {
    /* Once only, even if the element is moved */
    if (this.#isStarted) return
    this.#isStarted = true
    void this.#show()
  }

  async #show() {
    const parameter: Record<string, ParameterValue | null> = JSON.parse(this.getAttribute('parameter') ?? '{}')
    const asked = Object.keys(parameter).filter((name) => parameter[name] === null)
    const address = new URLSearchParams(window.location.search)
    const given = Object.fromEntries(asked.map((name) => [name, address.get(name)?.trim() ?? '']))

    const status = document.createElement('p')
    status.setAttribute('role', 'status')
    this.prepend(...(asked.length > 0 ? [withoutScripts(form(given))] : []), status)
    if (Object.values(given).includes('')) return

    const plural = this.getAttribute('plural') ?? 'results'
    status.textContent = 'Loading…'
    this.setAttribute('aria-busy', 'true')
    try {
      const items = await this.#find({ ...parameter, ...given } as Record<string, ParameterValue>)
      const limit = Number(this.getAttribute('limit') ?? Infinity)
      const pageSize = this.getAttribute('page-size')
      const list = html`<ul>${items.slice(0, limit)}</ul>`
      status.textContent = items.length === 0 ? `No ${plural} found.` : asked.length > 0 ? `${items.length} ${items.length === 1 ? 'result' : plural}` : ''
      status.hidden = status.textContent === ''
      if (items.length > 0) status.after(withoutScripts(pageSize ? html`<page-list${attributes({ 'page-size': pageSize, plural })}>${list}</page-list>` : list))
      const all = this.querySelector<HTMLElement>('.all')
      if (all) all.hidden = items.length <= limit
    } catch (error) {
      console.error(error)
      status.textContent = `The ${plural} can’t be shown at the moment.`
    }
    this.removeAttribute('aria-busy')
  }

  async #find(values: Record<string, ParameterValue>) {
    const endpoint = this.getAttribute('endpoint')!
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Accept: 'text/turtle, application/n-triples;q=0.9' },
      body: new URLSearchParams({ query: withParameters(this.getAttribute('query')!, values) }),
    })
    if (!response.ok) throw new Error(`${endpoint} answered ${response.status}: ${await response.text()}`)
    return resultItems(results, {
      orderBy: JSON.parse(this.getAttribute('order-by') ?? '[]'),
      turtle: await response.text(),
      from: endpoint,
      type: this.getAttribute('type')!,
      page: { path: window.location.pathname, language: document.documentElement.lang },
    })
  }
}

const form = (given: Record<string, string>) => html`<form class="query-form">
  ${Object.entries(given).map(([name, value]) => html`<label>${capitalised(inWords(name))} <input${attributes({ name, value })} required></label>`)}
  <button>Search</button>
</form>`

customElements.define('query-list', QueryList)
