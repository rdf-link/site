/* The kinds of value that a property can have, by the datatype that its model gives it: how each is
   written in YAML, in RDF, and in the objects of templates. */
import { ResourceDate } from '@rdf-link/object/resource'
import { RDF, XSD } from '@rdf-link/vocabulary'
import { LiteralAs, type TermWrapper } from '@rdfjs/wrapper'
import { isDate } from '../utils/date.ts'
import { isObject } from '../utils/object.ts'
import { plainText, renderMarkdown } from '../utils/markdown.ts'

export interface IKind {
  /* What each value has to be in YAML, in words */
  is: string
  test: (value: unknown) => boolean
  /* Those of its literals. A context gives a key a single one, the first */
  datatypes: string[]
  /* What an object has for one */
  as: (term: TermWrapper) => unknown
  /* That as structured data has it: the same, by default */
  json?: (value: any) => unknown
}

const isLanguage = (value: unknown) => /^[a-z]{2,3}(-[A-Za-z0-9]{1,8})*$/.test(String(value))

const isText = (value: unknown) => typeof value === 'string'

const TEXT: IKind = { is: 'text', test: isText, datatypes: [XSD.string], as: LiteralAs.string }

export const KINDS = {
  Boolean: { is: 'true or false', test: (value) => typeof value === 'boolean', datatypes: [XSD.boolean], as: LiteralAs.boolean },
  Date: { is: 'a date, such as 2026-12-21 or 2026-12-21T16:30:00Z', test: isDate, datatypes: [XSD.date, XSD.dateTime], as: ResourceDate.as, json: ({ text }: ResourceDate) => text },
  Integer: { is: 'a whole number', test: Number.isInteger, datatypes: [XSD.integer], as: LiteralAs.number },
  /* Values by name, as they are, which nothing else describes */
  Json: { is: 'values, by name', test: isObject, datatypes: [RDF.JSON], as: ({ value }) => JSON.parse(value) },
  /* In the language of what has it, or in several, by their tags */
  LangString: {
    ...TEXT,
    is: 'text, or text by the tags of its languages, such as en',
    test: (value) => isText(value) || (isObject(value) && Object.entries(value).every(([tag, text]) => isLanguage(tag) && isText(text))),
    datatypes: [RDF.langString],
  },
  Language: { ...TEXT, is: 'the tag of a language, such as en or pt-BR', test: isLanguage },
  /* With no datatype of its own */
  Markdown: { ...TEXT, json: (text: string) => plainText(renderMarkdown(text)) },
  Number: { is: 'a number', test: Number.isFinite, datatypes: [XSD.double], as: LiteralAs.number },
  PositiveInteger: { is: 'a whole number, from 1', test: (value) => Number.isInteger(value) && Number(value) > 0, datatypes: [XSD.positiveInteger], as: LiteralAs.number },
  Text: TEXT,
  /* As it is written */
  Url: { is: 'an address, without spaces', test: (value) => isText(value) && /^\S+$/.test(String(value)), datatypes: [XSD.anyURI], as: ({ value }) => value },
} satisfies Record<string, IKind>

export type Datatype = keyof typeof KINDS
