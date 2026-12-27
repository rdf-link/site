/* The rules that values are checked by, for the kinds of value in value.ts, and how the problems
   that they find are worded. */

/* What a site has, for the checks of what names it */
export interface IKnown {
  /* The addresses of its pages */
  pages: Set<unknown>
  /* By name and by address */
  links: Set<unknown>
  authors: Set<unknown>
  /* The addresses of its files, and of those that this package publishes with them */
  files: Set<unknown>
  /* With the series */
  collections: Set<unknown>
  /* Those of them whose members are pages */
  pageCollections: Set<unknown>
  /* The names of the templates that a page can have */
  templates: Set<unknown>
  /* The names of the types that a page can have in its front matter */
  pageTypes: string[]
  /* The names of the types that the members of a collection can have */
  memberTypes: string[]
}

/* The problems with a value, each starting with the name of its property */
export type Check = (name: string, value: unknown, known: IKnown) => string[]

/* A value as a problem says it */
export function show(value: unknown): string {
  const text = JSON.stringify(value) ?? String(value)
  return text.length > 60 ? `${text.slice(0, 57)}...` : text
}

export const rule = (expected: string, test: (value: unknown, known: IKnown) => boolean): Check =>
  (name, value, known) => (test(value, known) ? [] : [`${name} must be ${expected}, not ${show(value)}`])

export const matches = (expected: string, pattern: RegExp): Check =>
  rule(expected, (value) => typeof value === 'string' && pattern.test(value))

export const oneOf = (...values: readonly string[]): Check =>
  rule(values.length > 1 ? `one of ${values.join(', ')}` : String(values[0]), (value) => values.some((one) => one === value))

/* YAML reads 1.0 as a number, which would show as 1 */
export const text: Check = (name, value) => (typeof value === 'string' ? []
  : [`${name} must be text${typeof value === 'object' ? '' : ', in quotes'}, not ${show(value)}`])

/* Text that names something the site has */
export const named = (what: string, exists: (value: string, known: IKnown) => boolean): Check => (name, value, known) => {
  if (typeof value !== 'string') return text(name, value, known)
  return exists(value, known) ? [] : [`${name} names ${value}, which is not ${what}`]
}

/* The first check, then the second for what is fine so far */
export const then = (first: Check, second: Check): Check => (name, value, known) => {
  const problems = first(name, value, known)
  return problems.length > 0 ? problems : second(name, value, known)
}

/* The property that a misspelled one is most like, when it is close */
export function suggestion(key: string, names: string[]): string {
  const [closest] = names.map((name) => ({ name, distance: distance(key.toLowerCase(), name.toLowerCase()) }))
    .filter((candidate) => candidate.distance <= 2)
    .sort((a, b) => a.distance - b.distance)
  return closest ? `. Did you mean ${closest.name}?` : ''
}

/* How many letters to add, remove or replace to get from one to the other */
function distance(from: string, to: string): number {
  let row = Array.from({ length: to.length + 1 }, (_, index) => index)
  for (let i = 1; i <= from.length; i++) {
    const next = [i]
    for (let j = 1; j <= to.length; j++) {
      next.push(Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (from[i - 1] === to[j - 1] ? 0 : 1)))
    }
    row = next
  }
  return row[to.length]!
}
