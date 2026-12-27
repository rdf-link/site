import type { Link } from '../shape/link.ts'
import type { IWritten } from './i_written.ts'

/* As written in data/link.yml, or as a default: a page has its own title */
export type ILinkEntry = IWritten<typeof Link>
