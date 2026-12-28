/* Indexes the pages for search with Pagefind (https://pagefind.app),
   into /pagefind, with the interface that <site-nav> opens. */
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { close, createIndex } from 'pagefind'

/* The pages are the HTML of each, by its address, which the results link to */
export async function publishSearch(output: string, pages: Map<string, string>): Promise<void> {
  const outputPath = path.join(output, 'pagefind')
  /* Pagefind leaves the files of earlier indexes there */
  await rm(outputPath, { recursive: true, force: true })
  try {
    const { index } = check(await createIndex())
    if (!index) throw new Error('Pagefind made no index')
    for (const [url, content] of pages) check(await index.addHTMLFile({ url, content }))
    check(await index.writeFiles({ outputPath }))
  } finally {
    await close()
  }
}

/* Pagefind returns its errors rather than throwing them */
function check<Result extends { errors: string[] }>(result: Result): Result {
  if (result.errors.length > 0) throw new Error(`Pagefind: ${result.errors.join('; ')}`)
  return result
}
