/* The classes of the objects of a site's own types: each has what a page has, and a property
   for each that its type declares, which is RDF underneath, as with those of
   @rdf-link/object. One with a maxCount of 1 is a value, or undefined, and any other is a
   set. */
import { File } from '@rdf-link/object/file'
import { Page, PageDate } from '@rdf-link/object/page'
import { LiteralAs, LiteralFrom, NamedNodeAs, NamedNodeFrom, OptionalAs, OptionalFrom, SetFrom, TermAs, TermFrom, type TermWrapper } from '@rdfjs/wrapper'
import type { Datatype, IPropertyEntry, ITypeEntry, ObjectClass, ValueClass } from '../type/mod.ts'

type As = Parameters<typeof SetFrom.subjectPredicate<unknown>>[2]
type From = Parameters<typeof SetFrom.subjectPredicate<any>>[3]

/* How the values of each datatype, or class, are read and written */
const MAPPINGS: Record<Datatype | ValueClass, { as: As, from: From }> = {
  Boolean: { as: LiteralAs.boolean, from: LiteralFrom.boolean },
  Date: { as: PageDate.as, from: PageDate.from },
  File: { as: TermAs.instance(File), from: TermFrom.instance },
  Integer: { as: LiteralAs.number, from: LiteralFrom.integer },
  /* With no datatype of its own */
  Markdown: { as: LiteralAs.string, from: LiteralFrom.string },
  Number: { as: LiteralAs.number, from: LiteralFrom.double },
  Page: { as: TermAs.instance(Page), from: TermFrom.instance },
  Text: { as: LiteralAs.string, from: LiteralFrom.string },
  Url: { as: NamedNodeAs.string, from: NamedNodeFrom.string },
}

export const kindOf = ({ class: referred, datatype }: IPropertyEntry): Datatype | ValueClass => referred ?? datatype!

export function declaredClass(type: ITypeEntry): ObjectClass {
  const Declared = class extends Page {}
  for (const [name, property] of Object.entries(type.property ?? {})) {
    const { path, maxCount } = property
    const { as, from } = MAPPINGS[kindOf(property)]
    Object.defineProperty(Declared.prototype, name, maxCount === 1
      ? {
          get(this: TermWrapper) { return OptionalFrom.subjectPredicate(this, path, as) },
          set(this: TermWrapper, value: unknown) { OptionalAs.object(this, path, value, from) },
        }
      : { get(this: TermWrapper) { return SetFrom.subjectPredicate(this, path, as, from) } })
  }
  return Declared as unknown as ObjectClass
}
