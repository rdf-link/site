/* Objects of the things in a graph. */
import type { TermWrapper } from '@rdfjs/wrapper'

/* Whether two objects are of the same thing. Each time that a property is read, its value is
   another object, so they are never one and the same */
export const isSame = (one: { value: string } | undefined, other: { value: string } | undefined) => one !== undefined && one.value === other?.value

/* The same thing, as an object of another class */
export const as = <Kind extends TermWrapper>(Class: new (...values: any[]) => Kind, thing: TermWrapper): Kind => new Class(thing, thing.dataset, thing.factory)
