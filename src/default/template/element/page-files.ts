/* The files that a page is published as, one for each of its formats, HTML first: with
   the media type of each, and what it is called. The feed and robots.txt have a fixed address,
   that of their only file. */
import { fileOf } from '../../../site/mod.ts'
import { localName } from '../../../utils/words.ts'
import type { View } from '../../../view/mod.ts'
import { FILE } from '../../../vocabulary/mod.ts'

export default function pageFiles({ page }: View) {
  return [...page.formats].sort((a, b) => Number(b.value === FILE.Html) - Number(a.value === FILE.Html)).map(({ value, mediaType, extensions }) => ({
    url: fileOf(page, [...extensions][0]!),
    mediaType,
    name: value === FILE.Html ? 'HTML' : localName(value),
  }))
}
