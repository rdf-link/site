/* The types of what a site's files have, worked out from the shapes that declare it, in
   shape. */
import type { PageContribution } from '../shape/page-contribution.ts'
import type { ByLanguage, OneOrMore } from './i_page.ts'
import type { IDefaultPropertyEntry } from './i_type.ts'

/* The shapes that a node can name, of what is written in place */
interface INodes {
  PageContribution: typeof PageContribution
}

interface IShape {
  readonly property: Readonly<Record<string, IDefaultPropertyEntry>>
}

type Literal<Datatype> = Datatype extends 'Boolean' ? boolean : Datatype extends 'Integer' | 'Number' ? number : string

/* One of the values of a property. One that is worked out has none, as it can't be written */
type Value<Property> = Property extends { in: readonly (infer Name)[] } ? Name
  : Property extends { uniqueLang: true } ? ByLanguage
  : Property extends { node: infer Node } ? (Node extends keyof INodes ? IWritten<INodes[Node]> : never)
  : Property extends { property: infer Nested extends IShape['property'] }
    ? IWritten<{ property: Nested }> | (Property extends { datatype: infer Datatype } ? Literal<Datatype> : never)
  : Property extends { datatype: infer Datatype } ? Literal<Datatype>
  : Property extends { class: string } ? string
  : never

/* Alone, or as a list when there can be several. Text by language is one value */
type Values<Property> = Property extends { maxCount: 1 } | { uniqueLang: true } ? Value<Property> : OneOrMore<Value<Property>>

type Properties<Shape extends IShape> = Shape['property']

/* The names of the properties that can be written */
type Name<Shape extends IShape> = { [Key in keyof Properties<Shape>]: [Value<Properties<Shape>[Key]>] extends [never] ? never : Key }[keyof Properties<Shape>]

type RequiredName<Shape extends IShape> = { [Key in Name<Shape>]: Properties<Shape>[Key] extends { minCount: 1 } ? Key : never }[Name<Shape>]

/* What a shape says can be written, by property. One that isn't required can be left out,
   or empty */
export type IWritten<Shape extends IShape> =
  & { [Key in RequiredName<Shape>]: Values<Properties<Shape>[Key]> }
  & { [Key in Exclude<Name<Shape>, RequiredName<Shape>>]?: Values<Properties<Shape>[Key]> | null | undefined }

/* The same, with nothing required, for what can come from somewhere else, such as defaults */
export type IPartlyWritten<Shape extends IShape> = { [Key in Name<Shape>]?: Values<Properties<Shape>[Key]> | null | undefined }
