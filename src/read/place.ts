import type { IEntry } from './entries.ts'

/* Where something is written, for errors */
export const placeOf = ({ file, name, text }: IEntry): string => (text === undefined && name ? `${file}: ${name}` : file)
