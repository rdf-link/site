/* Publishes the site's images and other files. */
import { cp } from 'node:fs/promises'
import path from 'node:path'

/* Copies what is in the site's assets, such as /img and /icon, over any default
   icon with the same name */
export async function publishAssets(source: string, output: string): Promise<void> {
  await cp(path.join(source, 'asset'), output, {
    recursive: true,
    filter: (file) => path.basename(file) !== '.DS_Store',
  })
}
