import type { Markup } from '../utils/markup.ts'

/* What the html tag takes as a value: lists, and the sets of objects, are joined. A text that
   can be in several languages, which is a map, is not one: the text function chooses */
export type IHtmlValue = Markup | string | number | boolean | null | undefined | (Iterable<IHtmlValue> & { get?: never })
