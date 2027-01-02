/* Checks what a site's files say before it is RDF, which leaves out what it can't read: that every
   key is a property of what has it, with the kind of value that it takes, and what the graph has no
   place for, such as templates. What the values can be is for the shapes: see validate.ts. */
import { oneOf, propertiesOf, unknownKeys, type Property, type Type, type Types } from '../model/mod.ts'
import { placeOf, withoutTargets, type IEntries, type IEntry, type IFolder, type Values } from '../read/mod.ts'
import { isDate, timestamp } from '../utils/date.ts'
import { list } from '../utils/list.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { orderFrom } from '../utils/order.ts'
import { suggestion } from '../utils/suggestion.ts'
import { extensionOf, pageUrl } from '../utils/url.ts'

/* What pages can name: the formats that any can have, by extension, and the templates */
interface IKnown {
  formats: string[]
  templates: string[]
}

export function problemsInEntries(layers: IFolder[], all: IEntries, known: IKnown, hasSource: (source: string) => boolean): string[] {
  const { entries, leftOut, site, types } = all
  const pageTypes = types.all.filter((type) => type.is('Page'))
  const files = entries.filter(({ type }) => type.is('File')).map(({ name }) => name)

  const pageProperties = [...new Set(pageTypes.flatMap((type) => [...type.properties.values()]).filter(({ isDerived }) => !isDerived).map(({ name }) => name))]

  const check = (values: Values, properties: Map<string, Property>) => Object.values(checkKeys(values, properties, types)).flat()

  const checkDefaults = (pageDefaults: unknown): string[] => {
    const { override, ...forAll } = entriesOf(pageDefaults)
    const overrides = list(override).map(entriesOf)
    const urls = [...entries.filter(({ type }) => type.is('Page')).map(({ name }) => name), ...leftOut.map(({ url }) => url)]
    const targets = overrides.flatMap((one) => [...list(one.targetClass), ...list(one.targetNode).map((name) => pageUrl(String(name))), ...list(one.targetSubjectsOf)].flatMap((target) => Object.keys(withoutTargets(one)).map((key) => `${key} for ${target}`)))
    return [
      ...check(forAll, propertiesOf(['Page'], types)),
      ...overrides.flatMap((one) => [
        ...check(withoutTargets(one), propertiesOf(['Page', ...list(one.targetClass).map(String), ...entries.filter(({ name }) => list(one.targetNode).some((url) => pageUrl(String(url)) === name)).map(({ type }) => type.name)], types)),
        ...(one.targetClass || one.targetNode || one.targetSubjectsOf ? [] : ['targetClass is missing, or targetNode, or targetSubjectsOf']),
        ...list(one.targetNode).filter((name) => !urls.includes(pageUrl(String(name)))).map((name) => `targetNode names ${name}, which is not a page on this site`),
        ...list(one.targetSubjectsOf).filter((name) => !pageProperties.includes(String(name))).map((name) => `targetSubjectsOf names ${name}, which is not a property of a page${suggestion(String(name), pageProperties)}`),
        ...list(one.targetClass).flatMap((type) => oneOf('targetClass', type, pageTypes.map(({ name }) => name).filter((name) => name !== 'Page'))),
      ]).map((problem) => `override: ${problem}`),
      ...repeated(targets).map((one) => `override sets ${one} more than once`),
    ].map((problem) => `pageDefaults: ${problem}`)
  }

  const { namespacePrefix, namespaceUri, url } = site.values
  return [
    ...layers.flatMap(({ path, site: { pageDefaults, ...settings } }, level) => [
      ...check(settings, site.type.properties),
      ...checkDefaults(pageDefaults),
    ].map((problem) => `${level < layers.length - 1 ? `${path}/` : ''}site.yml: ${problem}`)),
    ...[
      ...(/^[a-z][a-z0-9-]*$/i.test(String(namespacePrefix)) ? [] : [`namespacePrefix must be letters, digits and hyphens, starting with a letter, not ${show(namespacePrefix)}`]),
      ...(namespaceUri && namespaceUri !== `${url}/` ? [`namespaceUri must be ${url}/, which is where its pages are`] : []),
      ...types.all.flatMap(({ list: listed, name, template }) => Object.entries({ list: listed, template }).filter(([, value]) => value && !known.templates.includes(value))
        .map(([key, value]) => `type: ${name}: ${key} names ${value}, which is not one of ${known.templates.sort().join(', ')}`)),
      ...types.all.flatMap(({ name, scripts, stylesheets }) => Object.entries({ stylesheet: stylesheets, script: scripts }).flatMap(([key, addresses]) => addresses.filter((address) => !/^https?:\/\//.test(address) && !files.includes(address))
        .map((address) => `type: ${name}: ${key} names ${address}, which is not a file of this site${suggestion(address, files)}`))),
    ].map((problem) => `site.yml: ${problem}`),
    ...entries.flatMap((entry) => [
      ...check(entry.written, entry.type.properties),
      ...checkType(entry, pageTypes),
      ...(entry.type.is('Page') ? checkPage(entry, known) : checkThing(entry, entries, types, hasSource)),
    ].map((problem) => `${placeOf(entry)}: ${problem}`)),
    ...undeclared(layers, entries).map((file) => `${file}: nothing says where it is published, as in /${file.replace(/^asset\//, '')}: { source: ${file} }`),
  ]
}

/* What is wrong with each key of one thing, or its values */
function checkKeys(values: Values, properties: Map<string, Property>, types: Types): Record<string, string[]> {
  /* The members of a collection with a query are its results, rather than from a source */
  const isMember = ({ hasSource, isOwn }: Type) => hasSource || (isOwn && Boolean(values.query))
  const keys = ['id', 'type', ...[...properties.values()].filter(({ isDerived }) => !isDerived).map(({ name }) => name)]
  return Object.fromEntries(Object.entries(values).map(([key, value]) => {
    const property = properties.get(key)
    if (!keys.includes(key)) return [key, unknownKeys({ [key]: value }, keys)]
    return [key, property && value !== null ? list(value).flatMap((item) => checkValue(item, property, types, isMember).map((problem) => `${key}${problem}`)) : []]
  }))
}

function checkValue(item: unknown, { classes, kind, written: { is, test } }: Property, types: Types, isMember: (type: Type) => boolean): string[] {
  /* Text with a space, which checkThing reads */
  if (classes[0] === 'Ordering') return typeof item === 'string' ? [] : [` must be a property, and asc or desc, such as dateIssued desc, not ${show(item)}`]
  /* Something described in place, such as a contribution */
  if (isObject(item) && !kind) return Object.values(checkKeys(item, propertiesOf(classes, types), types)).flat().map((problem) => `: ${problem}`)
  /* Those that things can be of, rather than those that only have properties for others */
  if (classes[0] === 'Class') return oneOf('', item, types.all.filter(isMember).map(({ name }) => name))
  /* Named by a title, which can have spaces */
  const { namedBy, properties } = types.get(classes[0] ?? '') ?? {}
  if (namedBy && properties?.get(namedBy)?.datatype === 'LangString') return typeof item === 'string' ? [] : [` must be text, in quotes, not ${show(item)}`]
  return test(item) ? [] : [` must be ${is.startsWith('text') && typeof item !== 'object' ? 'text, in quotes' : is}, not ${show(item)}`]
}

/* Without the keys that have problems, for the rest to be checked as RDF too */
export function readable(all: IEntries): IEntries {
  const read = (entry: IEntry): IEntry => {
    const problems = checkKeys(entry.values, entry.type.properties, all.types)
    return { ...entry, values: Object.fromEntries(Object.entries(entry.values).filter(([key]) => !problems[key]?.length)) }
  }
  return { ...all, site: read(all.site), entries: all.entries.map(read) }
}

/* That it has a type of its own, if any, which its file can have */
function checkType({ text, type, written }: IEntry, pageTypes: Type[]): string[] {
  if (!written.type) return []
  /* A Markdown file is of a page that is HTML */
  const types = type.is('Page') ? pageTypes.filter(({ extension }) => text === undefined || !extension) : type.lineage
  return oneOf('type', written.type, types.map(({ name }) => name))
}

function checkPage({ name: url, text, type, values }: IEntry, { formats, templates }: IKnown): string[] {
  const { dateIssued, dateModified, format, publishEndDate, publishStartDate, template } = values
  return [
    ...(/^\/([^\s?#]*[^\s?#/])?$/.test(url) ? [] : [`url must be an address on this site, such as /articles, not ${show(url)}`]),
    ...(text === undefined && type.extension && extensionOf(url) !== type.extension ? [`url must end with .${type.extension}, for a ${type.name}`] : []),
    ...(template && !templates.includes(String(template)) ? [`template names ${template}, which is not one of ${templates.sort().join(', ')}`] : []),
    ...(isDate(dateIssued) && isDate(dateModified) && timestamp(dateModified) < timestamp(dateIssued) ? [`dateModified, ${dateModified}, is before dateIssued, ${dateIssued}`] : []),
    ...(isDate(publishStartDate) && isDate(publishEndDate) && timestamp(publishEndDate) <= timestamp(publishStartDate) ? [`publishEndDate, ${publishEndDate}, is not after publishStartDate, ${publishStartDate}`] : []),
    ...(extensionOf(url) ? [] : list(format).flatMap((extension) => oneOf('format', extension, formats))),
    ...(!extensionOf(url) && !list(format).includes('html') ? ['format must have html, with any others'] : []),
  ]
}

function checkThing({ name, type, values: { endpoint, memberType, orderBy, page, parameter, query, source, target } }: IEntry, entries: IEntry[], types: Types, hasSource: (source: string) => boolean): string[] {
  const sortable = [...types.get(String(memberType))?.properties.values() ?? []].filter(({ isDerived, kind }) => kind && !isDerived).map((property) => property.name)
  return [
    ...(/\s/.test(name) ? ['must be a name without spaces'] : []),
    ...(type.is('Collection') && !type.is('PageSeries') && sortable.length > 0 ? list(orderBy).filter((one) => typeof one === 'string').flatMap((one) => {
      const order = orderFrom(one)
      return order ? oneOf('orderBy', order.orderProperty, sortable) : [`orderBy must be a property, and asc or desc, such as dateIssued desc, not ${show(one)}`]
    }) : []),
    ...(type.is('PageSeries') ? [
      ...(orderBy === undefined ? [] : ['orderBy is not for a series, which is in the order of its pages']),
      ...Object.entries({ endpoint, parameter, query }).filter(([, value]) => value !== undefined).map(([key]) => `${key} is not for a series, whose members are its pages`),
      ...(entries.some((other) => other.type.is('Collection') && !other.type.is('PageSeries') && other.name === name) ? ['is already the name of a collection'] : []),
      ...repeated(list(page)).map((one) => `lists ${one} more than once`),
    ] : []),
    ...(type.is('File') ? [
      ...(source ? [] : ['source is missing']),
      ...list(source).filter((one) => !hasSource(String(one))).map((one) => `its source, ${one}, is not there`),
      ...(name.startsWith('/') ? [] : ['must be an address, such as /img/photo.jpg']),
    ] : []),
    ...(type.is('Reference') && !target ? ['target is missing'] : []),
  ]
}

/* The files of the asset folder that nothing is made from. A site can do without those of its base */
function undeclared(layers: IFolder[], entries: IEntry[]): string[] {
  const { assets } = layers.at(-1)!
  const sources = new Set(entries.flatMap(({ values }) => list(values.source)))
  return assets.filter((file) => !sources.has(file))
}

const repeated = <Item>(items: Item[]): Item[] => [...new Set(items.filter((item, index) => items.indexOf(item) !== index))]

/* A value as a problem says it */
function show(value: unknown): string {
  const text = JSON.stringify(value) ?? String(value)
  return text.length > 60 ? `${text.slice(0, 57)}...` : text
}
