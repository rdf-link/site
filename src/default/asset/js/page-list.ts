/* <page-list>: shows part of the list in it, of pages or other things, as the page's address
   asks, as a Lit web component. /articles?tag=ink shows only the pages with
   the tag Ink, in any case, and says above the list how many there are, with a
   link to show all. With a page size, /articles?page=2 shows the second page
   of the list, or of those with the tag, with links below it to the previous
   and next ones. An address with the id of an item, or of something in it,
   such as /authors#ada, shows the page with that item. Without JavaScript,
   the whole list shows.

   The items are those of the ol or ul in it, or else the elements in it.

   Each item of the list has its tags in its data-tags attribute, as JSON: the
   name of each, by its identifier. The address can have either. Items without
   it are hidden by any tag. Links to the current tag get aria-current, for the
   page's styles.

   Configured by its attributes:

   singular   What one item is called: page by default
   plural     What several items are called: pages by default
   page-size  How many items a page of the list has: all by default

   The parts are status and pagination. */
import { LitElement, css, html, nothing } from 'lit'
import { paginate } from '../../../utils/pagination.ts'

const normalise = (value: string) => String(value).trim().toLowerCase()

export class PageList extends LitElement {
  static override properties = {
    singular: { type: String },
    plural: { type: String },
    pageSize: { type: Number, attribute: 'page-size' },
    tag: { state: true },
    count: { state: true },
    page: { state: true },
    pageCount: { state: true },
  }

  /* Declared only, as Lit defines them: see properties */
  declare singular: string
  declare plural: string
  declare pageSize: number
  declare tag: string
  declare count: number
  declare page: number
  declare pageCount: number

  private items: HTMLElement[] = []
  private found: HTMLElement[] = []
  /* The page's title without the number of the page of the list */
  private baseTitle = ''

  static override styles = css`
    :host {
      display: block;
    }

    /* A readable line length, like the article's text */
    p {
      font-weight: bold;
      max-width: var(--article-text-max-width);
    }

    a {
      color: var(--link-color);
      transition: var(--link-transition);
    }

    a:hover {
      color: var(--link-color-hover);
    }

    /* The links at either side, where they stay without the other */
    nav {
      display: grid;
      font-family: var(--font-ui);
      gap: 1rem;
      grid-template-columns: 1fr auto 1fr;
      margin-top: 2rem;
      max-width: var(--article-text-max-width);
    }

    [rel='next'] {
      grid-column: 3;
      text-align: right;
    }

    nav span {
      grid-column: 2;
    }
  `

  constructor() {
    super()
    this.singular = 'page'
    this.plural = 'pages'
    this.pageSize = 0
    this.tag = ''
    this.count = 0
    this.page = 1
    this.pageCount = 1
  }

  /* The list is already there: module scripts run once the page is read */
  override connectedCallback() {
    super.connectedCallback()
    window.addEventListener('hashchange', this.showTarget)
    /* Once only, even if the element is moved */
    if (this.items.length > 0) return
    const [list] = this.children
    const root = this.children.length === 1 && list?.matches('ol, ul') ? list : this
    this.items = [...root.children] as HTMLElement[]
    const parameters = new URLSearchParams(window.location.search)
    const tag = parameters.get('tag')?.trim()
    this.found = tag ? this.filter(this.items, tag) : this.items
    this.baseTitle = document.title
    this.paginate(parameters.get('page'))
    this.showTarget()
  }

  override disconnectedCallback() {
    super.disconnectedCallback()
    window.removeEventListener('hashchange', this.showTarget)
  }

  /* The page with what the address points to, if it is in the list */
  private showTarget = () => {
    const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)))
    const index = target ? this.found.findIndex((item) => item.contains(target)) : -1
    if (index < 0 || !this.pageSize) return
    this.paginate(String(Math.floor(index / this.pageSize) + 1))
    /* It wasn't there when the browser looked for it, or has moved since */
    target?.scrollIntoView()
  }

  /* The items with the tag */
  filter(items: HTMLElement[], tag: string): HTMLElement[] {
    const wanted = normalise(tag)
    const tagOf = (item: HTMLElement) => Object.entries(JSON.parse(item.dataset.tags || '{}') as Record<string, string>)
      .find((names) => names.some((name) => normalise(name) === wanted))
    const found = items.filter((item) => tagOf(item) !== undefined)
    /* As the page writes it, rather than the address */
    const [identifier, name] = (found[0] && tagOf(found[0])) ?? [tag, tag]
    this.tag = name
    this.count = found.length

    for (const link of this.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      const { origin, pathname, searchParams } = new URL(link.href)
      if (origin === window.location.origin && pathname === window.location.pathname
        && normalise(searchParams.get('tag') ?? '') === normalise(identifier)) link.setAttribute('aria-current', 'true')
    }

    document.title = `Tagged “${this.tag}” - ${document.title}`
    return found
  }

  /* Hides every item but those found that are on the page wanted */
  paginate(wanted: string | null) {
    const { page, pageCount, start, end } = paginate(this.found.length, this.pageSize, wanted)
    this.page = page
    this.pageCount = pageCount
    const shown = new Set(this.found.slice(start, end))
    for (const item of this.items) item.hidden = !shown.has(item)
    document.title = page > 1 ? `Page ${page} - ${this.baseTitle}` : this.baseTitle
  }

  /* The address of a page of the list, with the same tag */
  private addressOf(page: number) {
    const parameters = new URLSearchParams(window.location.search)
    if (page === 1) parameters.delete('page')
    else parameters.set('page', String(page))
    const query = parameters.toString()
    return `${window.location.pathname}${query && `?${query}`}`
  }

  override render() {
    return html`
      ${this.tag ? html`<p part="status" role="status">${this.count} ${this.count === 1 ? this.singular : this.plural}
        tagged “${this.tag}”.
        <a href=${window.location.pathname}>Show all ${this.plural}</a></p>` : nothing}
      <slot></slot>
      ${this.pageCount > 1 ? html`<nav part="pagination" aria-label="Pagination">
        ${this.page > 1 ? html`<a href=${this.addressOf(this.page - 1)} rel="prev">Previous</a>` : nothing}
        <span>Page ${this.page} of ${this.pageCount}</span>
        ${this.page < this.pageCount ? html`<a href=${this.addressOf(this.page + 1)} rel="next">Next</a>` : nothing}
      </nav>` : nothing}
    `
  }
}

customElements.define('page-list', PageList)
