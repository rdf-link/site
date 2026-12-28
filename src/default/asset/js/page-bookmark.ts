/* Bookmarks, as two Lit web components. The addresses of the bookmarked pages
   are kept in the browser's localStorage, as JSON, so they are only known to
   that browser:

   <page-bookmark>       A button that bookmarks a page, or removes its bookmark,
                         configured by its attributes:
                         url    The page's address on this site, such as /articles
                         name   What the page is called
   <page-bookmark-list>  The bookmarked pages by type, in alphabetical order,
                         each with its date and that button. Without JavaScript,
                         it shows what is in it. Configured by its attribute:
                         pages  The pages to show when they are bookmarked, as
                                JSON: a list of IBookmarkPage. Bookmarks of any
                                other page, such as one since removed, are left
                                out

   Both follow changes made elsewhere: by one another, or in another tab. When
   the browser doesn't allow storage, nothing is ever bookmarked.

   The part of the button is button, and those of the list heading and list. */
import { LitElement, css, html, nothing, type PropertyDeclarations } from 'lit'
import { formatDay } from '../../../utils/date.ts'
import type { IBookmarkPage } from '../../../utils/component.ts'

/*! Icon: Font Awesome Free by @fontawesome - https://fontawesome.com
   License - https://fontawesome.com/license/free Copyright 2026 Fonticons, Inc. */
const OUTLINE = 'M128 128C128 92.7 156.7 64 192 64L448 64C483.3 64 512 92.7 512 128L512 545.1C512 570.7 483.5 585.9 462.2 571.7L320 476.8L177.8 571.7C156.5 585.9 128 570.6 128 545.1L128 128z'
const INSIDE = 'M192 112C183.2 112 176 119.2 176 128L176 515.2L293.4 437C309.5 426.3 330.5 426.3 346.6 437L464 515.2L464 128C464 119.2 456.8 112 448 112L192 112z'
const icon = (path: string) => html`<svg viewBox="0 0 640 640" fill="currentColor" aria-hidden="true"><path d=${path}></path></svg>`
const BOOKMARK = icon(OUTLINE + INSIDE)
const BOOKMARKED = icon(OUTLINE)

const KEY = 'bookmarks'

/* The heading of each type of page in the list, in order. A page of any other
   type is with the last */
const HEADINGS = { Article: 'Articles', CollectionPage: 'Collections', Documentation: 'Documentation', Page: 'Pages' }

const typeOf = ({ type }: IBookmarkPage) => (Object.hasOwn(HEADINGS, type) ? type : 'Page')

/* Sent to the window when this page changes the bookmarks, as the browser's own
   storage event is only for other tabs */
const CHANGE = 'bookmarks-change'

/* Bookmarks were once saved with their page's details, as objects */
const addressOf = (value: unknown) => (typeof value === 'object' && value !== null && 'url' in value ? value.url : value)

function read(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value) ? value.map(addressOf).filter((url) => typeof url === 'string') : []
  } catch {
    return []
  }
}

function write(bookmarks: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(bookmarks))
  } catch {
    /* Not allowed, or full: read then has what was there before */
  }
  window.dispatchEvent(new Event(CHANGE))
}

/* An element that shows the bookmarks as they are now */
class BookmarkElement extends LitElement {
  static override properties: PropertyDeclarations = {
    bookmarks: { state: true },
  }

  /* Stops listening to the window */
  private listening?: AbortController | undefined

  /* Declared only, as Lit defines them: see properties */
  declare bookmarks: string[]

  constructor() {
    super()
    this.bookmarks = []
  }

  override connectedCallback() {
    super.connectedCallback()
    this.listening = new AbortController()
    const { signal } = this.listening
    const update = () => { this.bookmarks = read() }
    update()
    /* pageshow is for going back to a page that the browser kept as it was */
    for (const event of [CHANGE, 'storage', 'pageshow']) window.addEventListener(event, update, { signal })
  }

  override disconnectedCallback() {
    super.disconnectedCallback()
    this.listening?.abort()
  }
}

export class PageBookmark extends BookmarkElement {
  static override properties = {
    url: { type: String },
    name: { type: String },
  }

  /* Declared only, as Lit defines them: see properties */
  declare url: string
  declare name: string

  static override styles = css`
    :host {
      display: block;
    }

    button {
      background: none;
      border: 0;
      border-radius: .25rem;
      color: var(--link-color);
      cursor: pointer;
      display: block;
      font: inherit;
      padding: .3rem;
      transition: var(--link-transition);
    }

    button:hover {
      color: var(--link-color-hover);
    }

    svg {
      display: block;
      height: 1.4em;
      width: 1.4em;
    }
  `

  constructor() {
    super()
    this.url = ''
    this.name = ''
  }

  get isBookmarked() {
    return this.bookmarks.includes(this.url)
  }

  /* From what is stored now, which another tab may have changed */
  toggle() {
    const others = read().filter((url) => url !== this.url)
    write(this.isBookmarked ? others : [this.url, ...others])
  }

  override render() {
    return html`
      <button type="button" part="button" aria-pressed=${String(this.isBookmarked)}
        aria-label=${`Bookmark ${this.name || this.url}`} title=${this.isBookmarked ? 'Remove bookmark' : 'Bookmark'}
        @click=${this.toggle}>${this.isBookmarked ? BOOKMARKED : BOOKMARK}</button>
    `
  }
}

export class PageBookmarkList extends BookmarkElement {
  static override properties = {
    pages: { type: Array },
  }

  /* Declared only, as Lit defines them: see properties */
  declare pages: IBookmarkPage[]

  /* Like the lists of articles on the authors page, with a smaller button
     that keeps to the height of a line */
  static override styles = css`
    :host {
      display: block;
      max-width: var(--article-text-max-width);
    }

    /* Like the headings of the article, in base.css */
    h2 {
      font-family: var(--font-heading);
      font-size: 1.17em;
      margin: 1.4rem 0 1rem;
    }

    a {
      color: var(--link-color);
      transition: var(--link-transition);
    }

    a:hover {
      color: var(--link-color-hover);
    }

    page-bookmark {
      display: inline-block;
      font-size: .8em;
      margin-left: .2rem;
      vertical-align: middle;
    }

    page-bookmark::part(button) {
      padding: .1rem .3rem;
    }
  `

  constructor() {
    super()
    this.pages = []
  }

  /* The button that was pressed goes with its page, so the focus moves to the
     list, rather than back to the top of the page */
  async onClick() {
    await this.updateComplete
    this.renderRoot.querySelector<HTMLElement>('[tabindex]')?.focus()
  }

  override render() {
    const bookmarked = this.pages.filter(({ url }) => this.bookmarks.includes(url))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    if (bookmarked.length === 0) return html`<p tabindex="-1">No bookmarks yet.</p>`
    const groups = Object.entries(HEADINGS)
      .map(([type, heading]) => ({ type, heading, pages: bookmarked.filter((page) => typeOf(page) === type) }))
      .filter(({ pages }) => pages.length > 0)
    return html`<div tabindex="-1" role="group" aria-label="Bookmarks">${groups.map(({ type, heading, pages }) => html`
      <h2 part="heading" id=${type}>${heading}</h2>
      <ul part="list" aria-labelledby=${type}>
        ${pages.map(({ url, name, date }) => html`
          <li><a href=${url}>${name}</a>${date ? html`, <time datetime=${date}>${formatDay(date)}</time>` : nothing}
            <page-bookmark url=${url} name=${name} @click=${this.onClick}></page-bookmark></li>`)}
      </ul>`)}</div>`
  }
}

customElements.define('page-bookmark', PageBookmark)
customElements.define('page-bookmark-list', PageBookmarkList)
