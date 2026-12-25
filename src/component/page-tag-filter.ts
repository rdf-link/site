/* <page-tag-filter>: filters the list of pages in it by the tag in the page's
   address, as a Lit web component: /articles?tag=Ink shows only the pages
   with the tag Ink, in any case. Above the list, it says how many there are,
   with a link to show all. Without a tag in the address, or without
   JavaScript, the whole list shows.

   Each item of the list has its tags in its data-tags attribute, as JSON: a
   list of text. Items without it are hidden by any filter. Links to the
   current tag get aria-current, for the page's styles.

   Configured by its attributes:

   singular  What one item is called: page by default
   plural    What several items are called: pages by default

   The part is status. */
import { LitElement, css, html, nothing } from 'lit'

const normalise = (value: string) => String(value).trim().toLowerCase()

export class PageTagFilter extends LitElement {
  static override properties = {
    singular: { type: String },
    plural: { type: String },
    tag: { state: true },
    count: { state: true },
  }

  /* Declared only, as Lit defines them: see properties */
  declare singular: string
  declare plural: string
  declare tag: string
  declare count: number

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
  `

  constructor() {
    super()
    this.singular = 'page'
    this.plural = 'pages'
    this.tag = ''
    this.count = 0
  }

  /* The list is already there: module scripts run once the page is read */
  override connectedCallback() {
    super.connectedCallback()
    const tag = new URLSearchParams(window.location.search).get('tag')?.trim()
    if (tag && !this.tag) this.filter(tag)
  }

  filter(tag: string) {
    const wanted = normalise(tag)
    this.tag = tag
    this.count = 0

    for (const item of this.querySelectorAll('li')) {
      /* Lists inside an item, such as its tags, are not the list's own */
      if (item.parentElement?.closest('li')) continue
      const tags: string[] = JSON.parse(item.dataset.tags || '[]')
      const match = tags.find((candidate) => normalise(candidate) === wanted)
      item.hidden = match === undefined
      if (match === undefined) continue
      /* As the page writes it, rather than the address */
      if (this.count === 0) this.tag = match
      this.count++
    }

    for (const link of this.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      const { origin, pathname, searchParams } = new URL(link.href)
      if (origin === window.location.origin && pathname === window.location.pathname
        && normalise(searchParams.get('tag') ?? '') === wanted) link.setAttribute('aria-current', 'true')
    }

    document.title = `Tagged “${this.tag}” - ${document.title}`
  }

  override render() {
    return html`
      ${this.tag ? html`<p part="status" role="status">${this.count} ${this.count === 1 ? this.singular : this.plural}
        tagged “${this.tag}”.
        <a href=${window.location.pathname}>Show all ${this.plural}</a></p>` : nothing}
      <slot></slot>
    `
  }
}

customElements.define('page-tag-filter', PageTagFilter)
