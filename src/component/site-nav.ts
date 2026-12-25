/* <site-nav>: the site's navigation, a Lit web component around the header's
   nav element. Configured by its attributes:

   label       The label of its button: Menu by default
   search      Adds a search button after the nav, which opens Pagefind's
               search in a <pagefind-modal>. The element uses its own
               pagefind-modal child if it has one, to configure it, or adds one
   search-label  The label of the search button: Search by default

   On screens wide enough, the nav shows in place, in the header. On narrower
   ones, it is a menu over the whole window, sliding in from the left, opened
   and closed by one button. The button stays where it is, above the menu, to
   close it again; so do Escape and following a link or pressing a button in
   the menu, such as search. The open attribute reflects whether the menu is
   open, and setting it opens it.

   The nav stays in the page, so that it works without JavaScript, and is
   styled there: see header.css. So does the pagefind-modal, styled by
   Pagefind's own stylesheet; search needs JavaScript, so without it there is
   no search button. Its parts are button, menu and search. The icons of its
   buttons are embedded, so that they show with the component. */
import { LitElement, css, html, type PropertyValues } from 'lit'

/*! Icons: Font Awesome Free by @fontawesome - https://fontawesome.com
   License - https://fontawesome.com/license/free Copyright 2026 Fonticons, Inc. */
const icon = (path: string) => html`<svg viewBox="0 0 640 640" fill="currentColor" aria-hidden="true"><path d=${path}></path></svg>`
const MENU = icon('M96 160C96 142.3 110.3 128 128 128L512 128C529.7 128 544 142.3 544 160C544 177.7 529.7 192 512 192L128 192C110.3 192 96 177.7 96 160zM96 320C96 302.3 110.3 288 128 288L512 288C529.7 288 544 302.3 544 320C544 337.7 529.7 352 512 352L128 352C110.3 352 96 337.7 96 320zM544 480C544 497.7 529.7 512 512 512L128 512C110.3 512 96 497.7 96 480C96 462.3 110.3 448 128 448L512 448C529.7 448 544 462.3 544 480z')
const CLOSE = icon('M183.1 137.4C170.6 124.9 150.3 124.9 137.8 137.4C125.3 149.9 125.3 170.2 137.8 182.7L275.2 320L137.9 457.4C125.4 469.9 125.4 490.2 137.9 502.7C150.4 515.2 170.7 515.2 183.2 502.7L320.5 365.3L457.9 502.6C470.4 515.1 490.7 515.1 503.2 502.6C515.7 490.1 515.7 469.8 503.2 457.3L365.8 320L503.1 182.6C515.6 170.1 515.6 149.8 503.1 137.3C490.6 124.8 470.3 124.8 457.8 137.3L320.5 274.7L183.1 137.4z')
const SEARCH = icon('M480 272C480 317.9 465.1 360.3 440 394.7L566.6 521.4C579.1 533.9 579.1 554.2 566.6 566.7C554.1 579.2 533.8 579.2 521.3 566.7L394.7 440C360.3 465.1 317.9 480 272 480C157.1 480 64 386.9 64 272C64 157.1 157.1 64 272 64C386.9 64 480 157.1 480 272zM272 416C351.5 416 416 351.5 416 272C416 192.5 351.5 128 272 128C192.5 128 128 192.5 128 272C128 351.5 192.5 416 272 416z')

/* Pagefind's element, which has open once its script has run */
type Modal = HTMLElement & { open?: () => void }

export class SiteNav extends LitElement {
  static override properties = {
    label: { type: String },
    search: { type: Boolean },
    searchLabel: { type: String, attribute: 'search-label' },
    open: { type: Boolean, reflect: true },
  }

  private scheduled = false
  /* Stops listening to the page */
  private listening?: AbortController | undefined

  /* Declared only, as Lit defines them: see properties */
  declare label: string
  declare search: boolean
  declare searchLabel: string
  declare open: boolean

  static override styles = css`
    :host {
      display: block;
    }

    .toggle {
      display: none;
    }

    /* The nav, then the search button, in a row */
    .menu {
      align-items: center;
      display: flex;
      gap: var(--nav-gap);
    }

    /* Styled like the nav's links, in header.css, with their hover effect,
       in base.css */
    .search {
      background: none;
      border: 0;
      border-radius: .25rem;
      color: var(--color);
      cursor: pointer;
      display: block;
      font-family: inherit;
      font-size: 1.2rem;
      line-height: 1.6rem;
      opacity: .9;
      padding: .4rem 0;
      text-align: center;
      transition: opacity .2s ease-in-out, filter .2s ease-in-out;
    }

    .search:hover, .search:focus-visible {
      filter: drop-shadow(.04rem .04rem .05rem rgba(202, 201, 201, .4));
      opacity: 1;
    }

    /* Like every icon, in base.css */
    .search svg {
      height: var(--nav-icon-size);
      vertical-align: top;
      width: var(--nav-icon-size);
    }

    /* Below the same width as the table of contents button in
       page-table-of-contents.ts and the narrower paddings in root.css */
    @media (width < 920px) {
      .toggle {
        background: transparent;
        border: 0;
        color: var(--color);
        cursor: pointer;
        display: block;
        font: inherit;
        height: var(--nav-icon-size);
        margin: 4px 0;
        opacity: .9;
        padding: 0;
        /* Above the menu */
        position: relative;
        transition: opacity .2s ease-in-out, filter .2s ease-in-out;
        width: var(--nav-icon-size);
        z-index: 1000;
      }

      /* The hover effect of the header's links, in base.css */
      .toggle:hover, .toggle:focus-visible {
        filter: drop-shadow(.04rem .04rem .05rem rgba(202, 201, 201, .4));
        opacity: 1;
      }

      /* Larger, like the links in the menu */
      .search {
        font-size: 1.6rem;
        padding: .8rem 1.6rem;
      }

      .toggle svg {
        display: block;
        height: 100%;
        width: 100%;
      }

      /* The whole window, slid away to the left while closed, and hidden once
         it has, so that its links can't be tabbed to */
      .menu {
        background: var(--background);
        flex-direction: column;
        gap: 2rem;
        height: 100vh;
        justify-content: center;
        left: -100%;
        position: fixed;
        top: 0;
        transition: left .3s ease, visibility 0s .3s;
        visibility: hidden;
        width: 100%;
        z-index: 999;
      }

      :host([open]) .menu {
        left: 0;
        transition: left .3s ease;
        visibility: visible;
      }
    }
  `

  constructor() {
    super()
    this.label = 'Menu'
    this.search = false
    this.searchLabel = 'Search'
    this.open = false
    this.onKeydown = this.onKeydown.bind(this)
    this.onResize = this.onResize.bind(this)
    /* Following a link or pressing a button in the nav closes the menu. Clicks
       on the menu's own button come from the shadow root, as from the element */
    this.addEventListener('click', (event) => {
      if (this.open && event.target !== this && event.target instanceof Element && event.target.closest('a, button')) this.open = false
    })
  }

  /* The search modal, in the page rather than in the component, so that
     Pagefind's stylesheet applies to it, and outside the menu, so that it
     shows once the menu has closed */
  override connectedCallback() {
    super.connectedCallback()
    if (this.search && !this.modal) {
      const modal = document.createElement('pagefind-modal')
      modal.slot = 'search'
      this.append(modal)
    }
    if (this.modal) this.modal.slot = 'search'
  }

  get modal() {
    return this.querySelector<Modal>(':scope > pagefind-modal')
  }

  override disconnectedCallback() {
    super.disconnectedCallback()
    this.listen(false)
  }

  /* Only an open menu listens to the page: for Escape, and for resizing, which
     moves its button, or closes it once the window is wide enough for the nav */
  override updated(changed: PropertyValues<this>) {
    if (changed.has('open')) {
      this.listen(this.open)
      if (!this.open) this.toggleButton?.removeAttribute('style')
    }
    if (this.open) this.place()
  }

  listen(on: boolean) {
    this.listening?.abort()
    if (!on) return
    this.listening = new AbortController()
    const { signal } = this.listening
    document.addEventListener('keydown', this.onKeydown, { signal })
    window.addEventListener('resize', this.onResize, { signal })
  }

  get toggleButton() {
    return this.renderRoot.querySelector<HTMLElement>('.toggle')
  }

  override render() {
    return html`
      <button type="button" class="toggle" part="button"
        aria-controls="menu" aria-expanded=${String(this.open)} aria-label=${this.label}
        @click=${() => { this.open = !this.open }}>${this.open ? CLOSE : MENU}</button>
      <div id="menu" class="menu" part="menu"><slot></slot>${this.search ? html`
        <button type="button" class="search" part="search" aria-label=${this.searchLabel}
          @click=${this.openSearch}>${SEARCH}</button>` : ''}</div>
      <slot name="search"></slot>
    `
  }

  /* Closing the menu, as following a link in it does */
  openSearch() {
    this.open = false
    this.modal?.open?.()
  }

  onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      this.open = false
      this.toggleButton?.focus()
    }
  }

  onResize() {
    if (this.scheduled) return
    this.scheduled = true
    window.requestAnimationFrame(() => {
      this.scheduled = false
      if (this.open) this.place()
    })
  }

  /* The button stays where it was in the header, fixed there so that it
     stays above the menu even if the page scrolls behind it. The window
     getting wide enough for the nav hides the button, and closes the menu */
  place() {
    const button = this.toggleButton
    if (!button) return
    button.removeAttribute('style')
    if (getComputedStyle(button).display === 'none') {
      this.open = false
      return
    }
    const { top, left } = button.getBoundingClientRect()
    button.style.cssText = `position: fixed; top: ${top}px; left: ${left}px; margin: 0`
  }
}

customElements.define('site-nav', SiteNav)
