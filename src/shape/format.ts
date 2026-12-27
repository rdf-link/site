/* The formats of files, in format.yml. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { Format as FormatObject } from '@rdf-link/object/file'
import { FILE } from '@rdf-link/vocabulary'
import { parse } from 'yaml'
import { list } from '../utils/list.ts'
import { many, required } from './property.ts'
import { Shape } from './shape.ts'
import { Text } from './value.ts'

export const Format = new Shape(FormatObject, FILE.Format, {
  mediaType: required(FILE.mediaType, Text),
  /* Without the dot, such as ttl */
  extension: many(FILE.extension, Text, 'extensions'),
})

export type IFormat = typeof Format.written

/* By name, such as Turtle */
export const FORMATS: Record<string, IFormat> = parse(readFileSync(path.join(import.meta.dirname, 'format.yml'), 'utf8'))

const BY_EXTENSION = new Map(Object.entries(FORMATS).flatMap(([name, format]) => list(format.extension).map((extension) => [extension, { ...format, name }] as const)))

/* The format of the file at an address, or with a name, such as /icon/logo.svg#root */
export function formatOf(address: string): (IFormat & { name: string }) | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(address.replace(/[?#].*$/, ''))?.[1]
  return extension ? BY_EXTENSION.get(extension.toLowerCase()) : undefined
}
