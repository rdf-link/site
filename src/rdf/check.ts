/* Checks what a site's files say before it is RDF, which leaves out what it can't read: that every
   key is a property of what has it, with the kind of value that it takes, and what the graph has no
   place for, such as templates. What the values can be is for the shapes: see validate.ts. */
import { oneOf, propertiesOf, unknownKeys, type Property, type Type } from '../model/mod.ts'
import { placeOf, withoutTargets, type IEntries, type IEntry, type IFolder, type Values } from '../read/mod.ts'
import { isDate, timestamp } from '../utils/date.ts'
import { list } from '../utils/list.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { extensionOf, pageUrl } from '../utils/url.ts'

/* What pages can name: the formats that any can have, by extension, and the templates */
interface IKnown {
  formats: string[]
  templates: string[]
}

export function problemsInEntries(layers: IFolder[], all: IEntries, known: IKnown, hasSource: (source: string) => boolean): string[] {
  const { entries, leftOut, site, types } = all
  /* Those that things can be of, rather than those that only have properties for others */
  const typeNames = types.all.filter((type) => type.hasSource).map(({ name }) => name)
  const pageTypes = types.all.filter((type) => type.is('Page'))

  /* What is written of one thing: its keys, and their values */
  const check = (values: Values, properties: Map<string, Property>): string[] => {
    const keys = ['id', 'type', ...[...properties.values()].filter(({ isDerived }) => !isDerived).map(({ name }) => name)]
    return [
      ...unknownKeys(values, keys),
      ...Object.entries(values).filter(([key, value]) => properties.has(key) && keys.includes(key) && value !== null).flatMap(([key, value]) => list(value).flatMap((item) => checkValue(item, properties.get(key)!).map((problem) => `${key}${problem}`))),
    ]
  }

  const checkValue = (item: unknown, { classes, datatype, kind, written: { is, test } }: Property): string[] => {
    /* Something described in place, such as a contribution */
    if (isObject(item) && !kind) return check(item, propertiesOf(classes, types)).map((problem) => `: ${problem}`)
    if (classes[0] === 'Class') return oneOf('', item, typeNames)
    return (isObject(item) && datatype === 'LangString' ? Object.values(item) : [item]).filter((one) => !test(one))
      .map((one) => ` must be ${is}${is === 'text' && typeof one !== 'object' ? ', in quotes' : ''}, not ${show(one)}`)
  }

  const checkDefaults = (pageDefaults: unknown): string[] => {
    const { override, ...forAll } = entriesOf(pageDefaults)
    const overrides = list(override).map(entriesOf)
    const urls = [...entries.filter(({ type }) => type.is('Page')).map(({ name }) => name), ...leftOut.map(({ url }) => url)]
    const targets = overrides.flatMap((one) => [...list(one.targetClass), ...list(one.targetNode).map((name) => pageUrl(String(name)))].flatMap((target) => Object.keys(withoutTargets(one)).map((key) => `${key} for ${target}`)))
    return [
      ...check(forAll, propertiesOf(['Page'], types)),
      ...overrides.flatMap((one) => [
        ...check(withoutTargets(one), propertiesOf(['Page', ...list(one.targetClass).map(String), ...entries.filter(({ name }) => list(one.targetNode).some((url) => pageUrl(String(url)) === name)).map(({ type }) => type.name)], types)),
        ...(one.targetClass || one.targetNode ? [] : ['targetClass is missing, or targetNode']),
        ...list(one.targetNode).filter((name) => !urls.includes(pageUrl(String(name)))).map((name) => `targetNode names ${name}, which is not a page on this site`),
        ...list(one.targetClass).flatMap((type) => oneOf('targetClass', type, pageTypes.map(({ name }) => name).filter((name) => name !== 'Page'))),
      ]).map((problem) => `override: ${problem}`),
      ...repeated(targets).map((one) => `override sets ${one} more than once`),
    ].map((problem) => `pageDefaults: ${problem}`)
  }

  const { namespaceUri, url } = site.values
  return [
    ...layers.flatMap(({ path, site: { pageDefaults, ...settings } }, level) => [
      ...check(settings, site.type.properties),
      ...checkDefaults(pageDefaults),
    ].map((problem) => `${level < layers.length - 1 ? `${path}/` : ''}site.yml: ${problem}`)),
    ...[
      ...(namespaceUri && namespaceUri !== `${url}/` ? [`namespaceUri must be ${url}/, which is where its pages are`] : []),
      ...types.all.flatMap(({ list: listed, name, template }) => Object.entries({ list: listed, template }).filter(([, value]) => value && !known.templates.includes(value))
        .map(([key, value]) => `type: ${name}: ${key} names ${value}, which is not one of ${known.templates.sort().join(', ')}`)),
    ].map((problem) => `site.yml: ${problem}`),
    ...entries.flatMap((entry) => [
      ...check(entry.written, entry.type.properties),
      ...checkType(entry, pageTypes),
      ...(entry.type.is('Page') ? checkPage(entry, known) : checkThing(entry, entries, hasSource)),
    ].map((problem) => `${placeOf(entry)}: ${problem}`)),
    ...undeclared(layers, entries).map((file) => `${file}: nothing says where it is published, as in /${file.replace(/^asset\//, '')}: { source: ${file} }`),
  ]
}

/* That it has a type of its own, if any, which its file can have */
function checkType({ text, type, written }: IEntry, pageTypes: Type[]): string[] {
  if (!written.type) return []
  /* A Markdown file is of a page that is HTML */
  const types = type.is('Page') ? pageTypes.filter(({ extension }) => text === undefined || !extension) : type.lineage
  return oneOf('type', written.type, types.map(({ name }) => name))
}

function checkPage({ name: url, text, type, values: { dateIssued, dateModified, format, template } }: IEntry, { formats, templates }: IKnown): string[] {
  return [
    ...(/^\/([^\s?#]*[^\s?#/])?$/.test(url) ? [] : [`url must be an address on this site, such as /articles, not ${show(url)}`]),
    ...(text === undefined && type.extension && extensionOf(url) !== type.extension ? [`url must end with .${type.extension}, for a ${type.name}`] : []),
    ...(template && !templates.includes(String(template)) ? [`template names ${template}, which is not one of ${templates.sort().join(', ')}`] : []),
    ...(isDate(dateIssued) && isDate(dateModified) && timestamp(dateModified) < timestamp(dateIssued) ? [`dateModified, ${dateModified}, is before dateIssued, ${dateIssued}`] : []),
    ...(extensionOf(url) ? [] : list(format).flatMap((extension) => oneOf('format', extension, formats))),
    ...(!extensionOf(url) && !list(format).includes('html') ? ['format must have html, with any others'] : []),
  ]
}

function checkThing({ name, type, values: { page, source, target } }: IEntry, entries: IEntry[], hasSource: (source: string) => boolean): string[] {
  return [
    ...(/\s/.test(name) ? ['must be a name without spaces'] : []),
    ...(type.is('PageSeries') ? [
      ...(entries.some((other) => other.type.name === 'Collection' && other.name === name) ? ['is already the name of a collection'] : []),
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
