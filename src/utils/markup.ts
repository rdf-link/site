/* The html tag for templates: html`<p>${text}</p>` escapes every value, for
   HTML and XML alike, apart from what html or raw returned. Lists are joined,
   and null, undefined, true and false are left out, so that a condition can be
   written as ${page.title && html`<h1>${page.title}</h1>`}. */

/* What the html tag takes as a value: lists, and the sets of objects, are joined. A text that
   can be in several languages, which is a map, is not one: the text function chooses */
export type IHtmlValue = Markup | string | number | boolean | null | undefined | (Iterable<IHtmlValue> & { get?: never })

export class Markup {
  readonly value: string

  constructor(value: string) {
    this.value = value
  }

  toString(): string {
    return this.value
  }
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

const escape = (value: string | number) => String(value).replace(/[&<>"']/g, (character) => ENTITIES[character] ?? character)

function render(value: IHtmlValue): string {
  if (value === null || value === undefined || typeof value === 'boolean') return ''
  if (value instanceof Markup) return value.value
  /* Which language it should be in is for the template to say */
  if (typeof value === 'object' && 'get' in value) throw new Error('A template shows a text that can be in several languages: use text, as in ${text(page.title)}')
  if (typeof value === 'object') {
    if (!(Symbol.iterator in value)) throw new Error('A template shows an object as a whole, rather than one of its properties, such as the url of a file, or a date without time, as in ${time(page.dateIssued, formatDay)}')
    return Array.from(value, render).join('')
  }
  return escape(value)
}

export function html(strings: TemplateStringsArray, ...values: IHtmlValue[]): Markup {
  return new Markup(strings.reduce((result, string, index) => result + render(values[index - 1]) + string))
}

/* The same as html, for an image rather than part of a page */
export const svg = html

/* The same as html, or nothing when any of its values is missing: for a tag
   that only shows values that may not be there, as in
   optional`<h1>${page.title}</h1>` */
export function optional(strings: TemplateStringsArray, ...values: IHtmlValue[]): Markup | null {
  return values.every(isPresent) ? html(strings, ...values) : null
}

/* An empty list, or set, is as good as none */
const isPresent = (value: IHtmlValue) => (typeof value === 'object' && value && Symbol.iterator in value ? [...value].length > 0 : Boolean(value) || value === 0)

/* Markup from elsewhere, such as rendered Markdown, which is not escaped */
export const raw = (value: string) => new Markup(value)

/* The values there are, with the separator between them. Null when there are
   none, so that what goes around them can be left out too */
export function join(values: readonly IHtmlValue[], separator: string): IHtmlValue {
  const present = values.filter(isPresent)
  return present.length === 0 ? null : present.map((value, index) => [index > 0 && separator, value])
}

/* Attributes, each after a space: true is an attribute without a value, a
   list or an object is written as JSON, and null, undefined, false and '' are
   left out, as are empty lists */
export function attributes(values: Record<string, string | number | boolean | object | null | undefined>): (Markup | null)[] {
  return Object.entries(values).map(([name, value]) => {
    if (value === null || value === undefined || value === false || value === '') return null
    if (Array.isArray(value) && value.length === 0) return null
    if (value === true) return raw(` ${name}`)
    return html` ${raw(name)}="${typeof value === 'object' ? JSON.stringify(value) : value}"`
  })
}
