import type { IFolders } from './i_folders.ts'

/* prod leaves out the pages with a dateIssued in the future, and dev has them.
   Both leave out those with published: false */
export type Mode = 'dev' | 'prod'

export interface IBuildOptions extends IFolders {
  /* prod by default */
  mode?: Mode
}
