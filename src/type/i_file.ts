import type { Format } from '../shape/format.ts'
import type { IWritten } from './i_written.ts'

/* A format of files: its media type, such as text/turtle, and what their names end
   with, without the dot, such as ttl */
export type IFormat = IWritten<typeof Format>
