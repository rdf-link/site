/* Checks what a site's files say before it is RDF, which leaves out what it can't read: that every
   key has a term, with the kind of value that it takes, and what the graph has no place for, such
   as templates. What the values can be is for the shapes: see validate.ts. */
import { XSD } from '@rdf-link/vocabulary'
import type { IEntries, IFolder } from '../read/mod.ts'
import { MODEL, withoutTargets } from '../read/mod.ts'
import { problemsOf, unknownKeys } from '../type/own-type.ts'
import { isDate, timestamp } from '../utils/date.ts'
import { list } from '../utils/list.ts'
import { entriesOf, isObject } from '../utils/object.ts'
import { suggestion } from '../utils/suggestion.ts'
import { extensionOf, PAGE_FORMATS, pageUrl } from '../utils/url.ts'
import { typeName } from '../utils/words.ts'
import { contextOf, termsFor, valueTypeOf, type Context } from './context.ts'

/* What the values of each type are in YAML. Those of any other are text */
const KINDS: Record<string, { is: string, test: (value: unknown) => boolean }> = {
  [XSD.boolean]: { is: 'true or false', test: (value) => typeof value === 'boolean' },
  [XSD.date]: { is: 'a date, such as 2026-12-21 or 2026-12-21T16:30:00Z', test: isDate },
  [XSD.double]: { is: 'a number', test: Number.isFinite },
  [XSD.integer]: { is: 'a whole number', test: Number.isInteger },
  [XSD.positiveInteger]: { is: 'a whole number, from 1', test: (value) => Number.isInteger(value) && Number(value) > 0 },
  '@id': { is: 'an address, or a name, without spaces', test: (value) => typeof value === 'string' && /^\S+$/.test(value) },
  '@vocab': { is: 'a name, without spaces', test: (value) => typeof value === 'string' && /^\S+$/.test(value) },
}
const TEXT = { is: 'text', test: (value: unknown) => typeof value === 'string' }

const isType = (name: string) => /^[A-Z]/.test(name)

export function problemsInTypes({ data, types }: IFolder, context: Context, templates: string[]): string[] {
  const names = Object.keys(types).map(typeName)
  return Object.entries(types).flatMap(([file, declaration], index) => {
    const taken = entriesOf(declaration).subClassOf === 'Page' ? Object.keys(context) : ['id', 'type', 'title', 'description', 'url']
    return [
      ...(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(file) ? [] : ['its name must have only lowercase letters, digits and hyphens, such as music-event.yml']),
      ...(Object.hasOwn(context, names[index]!) ? [`${names[index]} is already the name of a type that every site has`] : []),
      ...(templates.includes(file) ? [`its name is that of a template that every site has: ${file}`] : []),
      ...problemsOf(declaration, taken),
      ...Object.entries(types).slice(0, index).filter(([, other]) => entriesOf(other).class === entriesOf(declaration).class).map(([other]) => `its class is that of type/${other}.yml already`),
      ...(/^https:\/\/ns\.rdf\.link\/(page|resource|file|site)\//.test(String(entriesOf(declaration).class)) ? ['its class is one that every site has already'] : []),
    ].map((problem) => `type/${file}.yml: ${problem}`)
  }).concat(Object.keys(data).filter((name) => !Object.hasOwn(MODEL, name) && !Object.hasOwn(entriesOf(data.collection), name)).map((name) => `data/${name}.yml: data/collection.yml has no collection ${name}, for it to have the members of`))
}

export function problemsInEntries(files: IFolder, entries: IEntries, templates: string[], hasSource: (source: string) => boolean): string[] {
  const context = contextOf(entries)
  const { data, types } = entries
  const typeNames = Object.keys(context).filter(isType)
  const pageTypes = ['Article', 'CollectionPage', 'Documentation', 'Page', ...types.filter(({ isPage }) => isPage).map(({ name }) => name)]
  const oneOf = (name: string, value: unknown, names: string[]) =>
    (names.includes(String(value)) ? [] : [`${name} must be one of ${names.join(', ')}, not ${show(value)}${String(value).length > 3 ? suggestion(String(value), names) : ''}`])

  /* What is written of one thing: its keys, and their values */
  const check = (values: object, type: unknown, others: string[] = []): string[] => {
    const terms = termsFor(context, type)
    const keys = ['id', 'type', ...others, ...Object.keys(terms).filter((key) => typeof terms[key] === 'object' && !isType(key) && !key.includes(':'))]
    return [
      ...unknownKeys(values, keys),
      ...Object.entries(values).filter(([key, value]) => keys.includes(key) && value !== null && !others.includes(key)).flatMap(([key, value]) => list(value).flatMap((item) => {
        const valueType = valueTypeOf(terms, terms[key])
        /* Something described in place, such as a contribution */
        if (isObject(item) && (valueType === undefined || valueType === '@id')) return check(item, undefined).map((problem) => `${key}: ${problem}`)
        const { is, test } = KINDS[valueType ?? ''] ?? TEXT
        const wrong = (isObject(item) && valueType === '@language' ? Object.values(item) : [item]).filter((one) => !test(one))
        return wrong.map((one) => `${key} must be ${is}${is === 'text' && typeof one !== 'object' ? ', in quotes' : ''}, not ${show(one)}`)
      })),
    ]
  }

  const { pageDefaults, ...config } = files.config
  const { override, ...forAll } = entriesOf(pageDefaults)
  const overrides = list(override).map(entriesOf)
  const targets = overrides.flatMap((one) => [...list(one.targetClass), ...list(one.targetNode).map((name) => pageUrl(String(name)))].flatMap((target) => Object.keys(withoutTargets(one)).map((key) => `${key} for ${target}`)))
  const problems = (file: string, found: string[]) => found.map((problem) => `${file}: ${problem}`)

  return [
    ...problems('config.yml', [
      ...check(config, 'Site'),
      ...(config.namespaceUri && config.namespaceUri !== `${config.url}/` ? [`namespaceUri must be ${config.url}/, which is where its pages are`] : []),
      ...check(forAll, undefined).map((problem) => `pageDefaults: ${problem}`),
      ...overrides.flatMap((one) => [
        ...check(withoutTargets(one), list(one.targetClass)[0]),
        ...(one.targetClass || one.targetNode ? [] : ['targetClass is missing, or targetNode']),
        ...list(one.targetNode).filter((name) => ![...data.page!.map(({ values }) => values.url), ...entries.leftOut.map(({ url }) => url)].includes(pageUrl(String(name)))).map((name) => `targetNode names ${name}, which is not a page on this site`),
        ...list(one.targetClass).flatMap((type) => oneOf('targetClass', type, [...pageTypes.filter((name) => name !== 'Page'), 'FeedPage', 'RobotsPage'])),
      ]).map((problem) => `pageDefaults: override: ${problem}`),
      ...repeated(targets).map((one) => `pageDefaults: override sets ${one} more than once`),
    ]),
    ...files.pages.flatMap(({ file, values }) => problems(file, [...check(values, values.type), ...oneOf('type', values.type ?? 'Article', pageTypes)])),
    ...Object.entries(data).flatMap(([name, all]) => all.filter(({ file }) => file.startsWith('data/')).flatMap((entry) => problems(`${entry.file}: ${entry.name}`, [
      ...check(files.data[name]?.[entry.name] ?? {}, entry.values.type),
      ...(/\s/.test(entry.name) ? ['must be a name without spaces'] : []),
      ...(name === 'page-series' && data.collection!.some((collection) => collection.name === entry.name) ? ['is already the name of a collection'] : []),
      ...(name === 'page-series' ? repeated(list(entry.values.page)).map((page) => `lists ${page} more than once`) : []),
      ...(name === 'collection' && !String(entry.values.memberType).startsWith('http') ? oneOf('memberType', entry.values.memberType, typeNames) : []),
      ...(name === 'collection' && isOwnData(entry.values.memberType, entries) && !files.data[entry.name] ? [`its members are missing, in data/${entry.name}.yml`] : []),
      ...(name === 'asset' && !entry.values.source ? ['source is missing'] : []),
      ...(name === 'asset' ? list(entry.values.source).filter((source) => !hasSource(String(source))).map((source) => `its source, ${source}, is not there`) : []),
      ...(name === 'asset' && !entry.name.startsWith('/') ? ['must be an address, such as /img/photo.jpg'] : []),
      ...(name === 'reference' && !entry.values.target ? ['target is missing'] : []),
    ]))),
    ...data.page!.flatMap(({ file, name, values: { dateIssued, dateModified, format, template, url } }) => problems(file.startsWith('data/') ? `${file}: ${name}` : file, [
      ...(/^\/([^\s?#]*[^\s?#/])?$/.test(String(url)) ? [] : [`url must be an address on this site, such as /articles, not ${show(url)}`]),
      ...(template && !templates.includes(String(template)) ? [`template names ${template}, which is not one of ${templates.join(', ')}`] : []),
      ...(isDate(dateIssued) && isDate(dateModified) && timestamp(dateModified) < timestamp(dateIssued) ? [`dateModified, ${dateModified}, is before dateIssued, ${dateIssued}`] : []),
      ...(extensionOf(String(url)) ? [] : list(format).flatMap((extension) => oneOf('format', extension, PAGE_FORMATS))),
      ...(!extensionOf(String(url)) && !list(format).includes('html') ? ['format must have html, with any others'] : []),
    ])),
    ...undeclared(files, entries).map((file) => `${file}: data/asset.yml doesn't say where it is published, as in /${file.replace(/^asset\//, '')}: { source: ${file} }`),
  ]
}

const isOwnData = (memberType: unknown, { types }: IEntries) => String(memberType).startsWith('http') || types.some(({ isPage, name }) => name === memberType && !isPage)

/* The files of the asset folder that nothing is made from */
function undeclared({ assets }: IFolder, { data }: IEntries): string[] {
  const sources = new Set((data.asset ?? []).flatMap(({ values }) => list(values.source)))
  return assets.filter((file) => !sources.has(file))
}

const repeated = <Item>(items: Item[]): Item[] => [...new Set(items.filter((item, index) => items.indexOf(item) !== index))]

/* A value as a problem says it */
function show(value: unknown): string {
  const text = JSON.stringify(value) ?? String(value)
  return text.length > 60 ? `${text.slice(0, 57)}...` : text
}
