/* <page-table-of-contents>: the table of contents of a page, as a Lit web
   component with its own template and styles. It marks the link to the section
   being read, with aria-current. Configured by its attributes:

   items     The sections, as JSON: a list of { "id", "title", "children" },
             where id is the id of the section's heading and children is a
             list of the same, for its subsections
   label     Its heading, and the label of its button: Table of contents by
             default
   numbered  Numbers the sections, as 1, 2, 2.1, like the headings of pages
             with headingStyle: Numbered

   On screens wide enough to show the aside beside the article, it shows in
   place. On narrower ones, it is a panel the full width of the page, opened
   and closed by one button. The panel sits just after the breadcrumb, and
   sticks to the top of the window once that scrolls away. The button stays
   above the panel, where it is, to close it again; so do Escape, a click
   outside and following a link. The open attribute reflects whether the panel
   is open, and setting it opens it. Where the component sits, beside or over
   the article, is up to the page: see layout.css and aside.css.

   It does no work while the page scrolls, apart from moving an open panel:
   intersection observers tell it when a heading crosses into or out of the top
   third of the window, which is where the current section changes, and when
   the end of the article comes into view, where the last section is current
   even if its heading can't scroll that far up.

   The parts are button, panel, heading, list and link. */
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit'
import type { ISection } from '../../../utils/component.ts'

/*! Icon: Font Awesome Free by @fontawesome - https://fontawesome.com
   License - https://fontawesome.com/license/free Copyright 2026 Fonticons, Inc. */
const ICON = html`<svg viewBox="0 0 640 640" fill="currentColor" aria-hidden="true"><path d="M112 208C138.5 208 160 186.5 160 160C160 133.5 138.5 112 112 112C85.5 112 64 133.5 64 160C64 186.5 85.5 208 112 208zM256 128C238.3 128 224 142.3 224 160C224 177.7 238.3 192 256 192L544 192C561.7 192 576 177.7 576 160C576 142.3 561.7 128 544 128L256 128zM256 288C238.3 288 224 302.3 224 320C224 337.7 238.3 352 256 352L544 352C561.7 352 576 337.7 576 320C576 302.3 561.7 288 544 288L256 288zM256 448C238.3 448 224 462.3 224 480C224 497.7 238.3 512 256 512L544 512C561.7 512 576 497.7 576 480C576 462.3 561.7 448 544 448L256 448zM112 528C138.5 528 160 506.5 160 480C160 453.5 138.5 432 112 432C85.5 432 64 453.5 64 480C64 506.5 85.5 528 112 528zM160 320C160 293.5 138.5 272 112 272C85.5 272 64 293.5 64 320C64 346.5 85.5 368 112 368C138.5 368 160 346.5 160 320z"></path></svg>`

export class PageTableOfContents extends LitElement {
  /* The current section is the last one whose heading is in this part of the
     window, from the top, or above it */
  static readingLine = 1 / 3

  static override properties = {
    items: { type: Array },
    label: { type: String },
    numbered: { type: Boolean, reflect: true },
    open: { type: Boolean, reflect: true },
    current: { state: true },
  }

  private atEnd: boolean
  private scheduled = false
  private headings: (HTMLElement | null)[] = []
  private observer?: IntersectionObserver
  private endObserver?: IntersectionObserver
  /* Stops listening to the page */
  private listening?: AbortController | undefined

  /* Declared only, as Lit defines them: see properties */
  declare items: ISection[]
  declare label: string
  declare numbered: boolean
  declare open: boolean
  declare current?: string | undefined

  static override styles = css`
    :host {
      display: block;
    }

    .toggle {
      display: none;
    }

    /* Below the same width as the menu of site-nav.ts */
    @media (width < 920px) {
      /* The page's own background, so the article doesn't show through the
         icon. The icon sits against the page's side padding, in line with the
         menu button of the header */
      .toggle {
        align-items: center;
        background: var(--main-text-background);
        border: 0;
        border-radius: .25rem;
        color: var(--main-text-color);
        cursor: pointer;
        display: flex;
        font: inherit;
        height: 3rem;
        justify-content: flex-end;
        opacity: .9;
        padding: 0;
        position: relative;
        transition: opacity .2s ease-in-out;
        width: 1.6rem;
        z-index: 1;
      }

      .toggle:hover, .toggle:focus-visible, :host([open]) .toggle {
        opacity: 1;
      }

      .toggle svg {
        height: var(--nav-icon-size);
        width: var(--nav-icon-size);
      }

      :host(:not([open])) .panel {
        display: none;
      }

      /* The full width of the window: place sets how far down, and the space
         above the content so that its first line is level with the button.
         Its text lines up with the page's, like the breadcrumb's */
      .panel {
        background: var(--main-text-background);
        border-bottom: 1px solid var(--table-border);
        /* Below the panel only: the negative spread keeps the blur from showing above it */
        box-shadow: 0 1.2rem 1.2rem -.6rem rgba(0, 0, 0, .15);
        box-sizing: border-box;
        color: var(--main-text-color);
        font-size: .95rem;
        left: 0;
        line-height: 1.4;
        max-height: 100vh;
        overflow-y: auto;
        padding: var(--padding-narrow);
        padding-block: 1rem 1.2rem;
        position: fixed;
        right: 0;
        top: 0;
      }
    }

    h2 {
      font-size: 1rem;
      margin: 0 0 .4rem;
    }

    ol {
      list-style: none;
      margin: 0;
      padding: 0;
    }

    li {
      margin: 0;
    }

    ol ol {
      padding-left: 1rem;
    }

    nav > ol > li > a {
      font-weight: 500;
    }

    a {
      color: inherit;
      display: block;
      padding: .4rem 0;
      text-decoration: none;
      transition: var(--link-transition);
    }

    a:hover, a:focus-visible {
      color: var(--link-color);
      text-decoration: underline;
    }

    /* The section being read */
    a[aria-current] {
      color: var(--link-color);
      font-weight: bold;
    }

    /* Each list counts its items, and each link shows the numbers of its list
       and the lists around it, such as 2.1 */
    :host([numbered]) ol {
      counter-reset: toc;
    }

    :host([numbered]) li a::before {
      counter-increment: toc;
      content: counters(toc, ".") " ";
      display: inline-block;
      font-weight: 500;
      min-width: 1rem;
    }

    :host([numbered]) li li a::before {
      font-weight: normal;
      min-width: 1.6rem;
    }

    :host([numbered]) li li li a::before {
      min-width: 2.3rem;
    }

    /* A box with a line on its left, beside the article */
    @media (min-width: 920px) {
      :host {
        border-left: 2px solid var(--main-highlight-3-background);
        font-size: .9rem;
        line-height: 1.4;
        padding: .6rem 1.3rem .7rem 1.2rem;
      }
    }

    /* In the open panel, the heading takes the button's row, leaving it room */
    @media (width < 920px) {
      h2 {
        align-items: center;
        display: flex;
        margin: 0 3.5rem .8rem 0;
        min-height: 3rem;
      }
    }
  `

  constructor() {
    super()
    this.label = 'Table of contents'
    this.items = []
    this.numbered = false
    this.atEnd = false
    this.open = false
    this.onKeydown = this.onKeydown.bind(this)
    this.onDocumentClick = this.onDocumentClick.bind(this)
    this.onViewportChange = this.onViewportChange.bind(this)
    this.onLinkClick = this.onLinkClick.bind(this)
  }

  override connectedCallback() {
    super.connectedCallback()
    this.addEventListener('click', this.onLinkClick)
    this.observe()
  }

  override disconnectedCallback() {
    super.disconnectedCallback()
    this.removeEventListener('click', this.onLinkClick)
    this.listen(false)
    this.unobserve()
  }

  /* The ids of the sections' headings, in the order of the list */
  get ids(): string[] {
    const flatten = (items: ISection[]): string[] => items.flatMap((item) => [item.id, ...flatten(item.children || [])])
    return flatten(this.items || [])
  }

  /* Only an open panel listens to the page: for Escape, clicks outside it, and
     scrolling or resizing, which move it */
  override updated(changed: PropertyValues<this>) {
    if (changed.has('open')) {
      this.listen(this.open)
      if (!this.open) this.panel?.removeAttribute('style')
    }
    if (this.open) this.place()
    if (changed.has('items') && changed.get('items') !== undefined) this.observe()
  }

  listen(on: boolean) {
    this.listening?.abort()
    if (!on) return
    this.listening = new AbortController()
    const { signal } = this.listening
    document.addEventListener('keydown', this.onKeydown, { signal })
    document.addEventListener('click', this.onDocumentClick, { signal })
    window.addEventListener('scroll', this.onViewportChange, { passive: true, signal })
    window.addEventListener('resize', this.onViewportChange, { signal })
  }

  get toggleButton() {
    return this.renderRoot.querySelector<HTMLElement>('.toggle')
  }

  get panel() {
    return this.renderRoot.querySelector<HTMLElement>('.panel')
  }

  override render() {
    return html`
      <button type="button" class="toggle" part="button"
        aria-controls="panel" aria-expanded=${String(this.open)}
        aria-label=${this.label} title=${this.label}
        @click=${() => { this.open = !this.open }}>${ICON}</button>
      <div id="panel" class="panel" part="panel">
        <nav aria-labelledby="heading">
          <h2 id="heading" part="heading">${this.label}</h2>
          ${this.renderList(this.items)}
        </nav>
      </div>
    `
  }

  renderList(items: ISection[]): TemplateResult {
    return html`
      <ol part="list">
        ${items.map((item) => html`
          <li><a part="link" href="#${item.id}"
            aria-current=${item.id === this.current ? 'location' : nothing}>${item.title}</a>${item.children?.length ? this.renderList(item.children) : nothing}</li>`)}
      </ol>
    `
  }

  /* Following a link in the panel closes it */
  onLinkClick(event: Event) {
    if (this.open && event.composedPath().some((node) => node instanceof HTMLAnchorElement)) this.open = false
  }

  onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      this.open = false
      this.toggleButton?.focus()
    }
  }

  onDocumentClick(event: Event) {
    if (!event.composedPath().includes(this)) this.open = false
  }

  /* Once a frame at most, while the page scrolls or the window changes size */
  onViewportChange() {
    if (this.scheduled) return
    this.scheduled = true
    window.requestAnimationFrame(() => {
      this.scheduled = false
      if (this.open) this.place()
    })
  }

  /* The panel's top is the top of the aside, just after the breadcrumb, or the
     top of the window once that has scrolled away. It ends where the aside
     does, with the article, and closes once its button has scrolled away. Its padding puts the first
     line of its content level with the button, which stays above it. The
     window getting wide enough for the aside beside the article hides the
     button, and closes the panel. Set on the element directly, as this runs
     as the page scrolls and nothing else needs to render */
  place() {
    const button = this.toggleButton
    const panel = this.panel
    if (!button || !panel) return
    if (getComputedStyle(button).display === 'none') {
      this.open = false
      return
    }
    const area = this.closest('aside') ?? this.parentElement ?? this
    const { top: areaTop, bottom } = area.getBoundingClientRect()
    const top = Math.max(areaTop, 0)
    const buttonTop = button.getBoundingClientRect().top
    if (buttonTop < 0) {
      this.open = false
      return
    }
    panel.style.top = `${top}px`
    panel.style.paddingTop = `${Math.max(buttonTop - top, 0)}px`
    panel.style.maxHeight = `calc(min(100vh, ${bottom}px) - ${top}px)`
  }

  /* Marking the current section whenever a heading crosses the reading line,
     or the end of the article comes into view or leaves it. The observers also
     call back once at the start, which marks the first section */
  observe() {
    this.unobserve()
    this.headings = this.ids.map((id) => document.getElementById(id))
    const headings = this.headings.filter((heading) => heading !== null)
    if (headings.length === 0) return
    const below = (1 - PageTableOfContents.readingLine) * 100
    this.observer = new IntersectionObserver(() => this.markCurrent(), {
      rootMargin: `0px 0px -${below}% 0px`,
    })
    for (const heading of headings) this.observer.observe(heading)

    const end = this.closest('main')?.querySelector('article')?.lastElementChild
    if (!end) return
    this.endObserver = new IntersectionObserver(([entry]) => {
      if (!entry) return
      this.atEnd = entry.isIntersecting && entry.boundingClientRect.bottom <= window.innerHeight
      this.markCurrent()
    }, { threshold: [0, 1] })
    this.endObserver.observe(end)
  }

  unobserve() {
    this.observer?.disconnect()
    this.endObserver?.disconnect()
  }

  /* The last heading above the reading line, or the first heading; the last
     heading once the end of the article is in view */
  markCurrent() {
    const line = window.innerHeight * PageTableOfContents.readingLine
    let current = 0
    if (this.atEnd) {
      current = this.headings.length - 1
    } else {
      this.headings.forEach((heading, index) => {
        if (heading && heading.getBoundingClientRect().top <= line) current = index
      })
    }
    this.current = this.ids[current]
  }
}

customElements.define('page-table-of-contents', PageTableOfContents)
