/* Checks how the types of a site are declared, before anything is made of them. */
import { list } from '../utils/list.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { suggestion } from '../utils/suggestion.ts'
import { KINDS } from './kind.ts'
import type { Declaration } from './property.ts'
import { parentsOf, superclassesOf, type ITypeSource } from './type.ts'

const MODEL_KEYS = ['class', 'subClassOf', 'include', 'uriSpace', 'extension', 'namedBy', 'plural', 'orderBy', 'internal', 'property']
const PROPERTY_KEYS = ['path', 'datatype', 'class', 'minCount', 'maxCount', 'label', 'ordered', 'derived', 'internal']

const isAddress = (value: unknown) => typeof value === 'string' && /^https?:\/\/\S+$/.test(value)

export const unknownKeys = (values: object, known: string[]): string[] =>
  Object.keys(values).filter((key) => !known.includes(key)).map((key) => `${key} is not a property it can have${suggestion(key, known)}`)

/* None for a value that is one of the names */
export const oneOf = (key: string, value: unknown, names: string[]): string[] =>
  (names.includes(String(value)) ? [] : [`${key} must be one of ${names.join(', ')}, not ${JSON.stringify(value) ?? value}${String(value).length > 3 ? suggestion(String(value), names) : ''}`])

export function problemsInTypes(sources: ITypeSource[]): string[] {
  const byName = new Map(sources.map((source) => [source.name, source]))
  const names = [...byName.keys()]
  /* Those that a type is a subclass of, however far, itself included when they go around */
  const ancestors = (name: string, seen = new Set<string>()): Set<string> => {
    for (const parent of parentsOf(entriesOf(byName.get(name)?.model))) if (!seen.has(parent)) ancestors(parent, seen.add(parent))
    return seen
  }
  const inheritedBy = (name: string) => new Map([...ancestors(name)].flatMap((parent) => Object.entries(entriesOf(byName.get(parent)?.model.property)).map(([key, item]) => [key, parent, entriesOf(item)] as const))
    .filter(([, , item]) => item.datatype || item.class).map(([key, parent]) => [key, parent]))

  return sources.flatMap(({ file, model, name }, index) => {
    const { class: address, property } = model
    const inherited = inheritedBy(name)
    return [
      ...(/^[A-Z][A-Za-z0-9]*$/.test(name) ? [] : [`its name, ${name}, must have only letters and digits, and start with a capital letter, such as MusicEvent`]),
      ...unknownKeys(model, MODEL_KEYS),
      ...(isAddress(address) ? [] : ['class must be a full address, such as https://schema.org/Event']),
      ...sources.slice(0, index).filter((other) => address && other.model.class === address).map((other) => `its class is that of ${other.name} already`),
      ...superclassesOf(model).flatMap((parent) => oneOf('subClassOf', parent, names.filter((one) => one !== name))),
      ...list(model.include).flatMap((one) => oneOf('include', one, names.filter((other) => other !== name))),
      ...(ancestors(name).has(name) ? [`${superclassesOf(model).length > 0 ? 'subClassOf' : 'include'} leads back to itself`] : []),
      ...['namedBy', 'orderBy'].filter((key) => model[key] !== undefined).flatMap((key) => oneOf(key, model[key], [...Object.keys(entriesOf(property)), ...inherited.keys()])),
      ...(property === undefined || property === null || isObject(property) ? [] : ['property must have properties, by name']),
      ...Object.entries(entriesOf(property)).flatMap(([key, item]) => propertyProblems(key, entriesOf(item), names, inherited.get(key)).map((problem) => `property: ${key}: ${problem}`)),
    ].map((problem) => `${file}: ${problem}`)
  })
}

function propertyProblems(name: string, item: Declaration, types: string[], from: string | undefined): string[] {
  const { class: classes, datatype, label, maxCount, minCount, path } = item
  const isCount = (value: unknown, least: number) => value === undefined || value === null || (Number.isInteger(value) && Number(value) >= least)
  return [
    ...(/^[a-z][A-Za-z0-9]*$/.test(name) ? [] : ['must be a name of letters and digits, starting with a lowercase letter']),
    ...unknownKeys(item, PROPERTY_KEYS),
    /* One that it has already can only be said more of */
    ...(from ? ['path', 'datatype', 'class'].filter((key) => Object.hasOwn(item, key)).map((key) => `it has this from ${from} already, so it can't have another ${key}`) : [
      ...(path === undefined || isAddress(path) ? [] : ['path must be a full address, such as https://schema.org/startDate']),
      ...(!datatype === !classes ? ['needs a datatype or a class, and only one of them'] : []),
      ...(datatype ? oneOf('datatype', datatype, Object.keys(KINDS)) : []),
      ...list(classes).flatMap((one) => oneOf('class', one, types)),
    ]),
    ...(isCount(minCount, 0) ? [] : ['minCount must be a whole number, from 0']),
    ...(isCount(maxCount, 1) ? [] : ['maxCount must be a whole number, from 1']),
    ...(Number(minCount ?? 0) > Number(maxCount ?? Infinity) ? [`minCount, ${minCount}, is more than maxCount, ${maxCount}`] : []),
    ...(label === undefined || label === null || typeof label === 'string' ? [] : ['label must be text']),
  ]
}
