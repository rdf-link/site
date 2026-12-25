import type { Markup } from '../utils/markup.ts'

/* What the html tag takes as a value */
export type IHtmlValue = Markup | string | number | boolean | null | undefined | readonly IHtmlValue[]
