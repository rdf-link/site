/* Texts in one language, of those that a site or a page has in several. */
import type { ByLanguage, InLanguage, TextName } from '../type/mod.ts'

type Texts = { [Name in TextName]?: ByLanguage | null | undefined }

const TEXTS: TextName[] = ['title', 'description', 'imageDescription']

/* A site or a page, with its texts in the language given */
export function withTextsIn<Thing extends Texts>(thing: Thing, language: string | null | undefined): InLanguage<Thing> {
  const texts = TEXTS.filter((name) => thing[name]).map((name) => [name, inLanguage(thing[name]!, language)])
  return { ...thing, ...Object.fromEntries(texts) }
}

/* The one with the tag of the language, or else one for the same language
   elsewhere, such as en for en-GB, or else the first */
function inLanguage(text: ByLanguage, language: string | null | undefined): string {
  if (typeof text === 'string') return text
  const texts = Object.entries(text)
  const wanted = language?.toLowerCase()
  const [, found = ''] = texts.find(([tag]) => tag.toLowerCase() === wanted)
    ?? texts.find(([tag]) => primary(tag) === primary(wanted ?? ''))
    ?? texts[0] ?? []
  return found
}

const primary = (tag: string) => tag.toLowerCase().split('-')[0]
