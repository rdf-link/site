/* Texts in one language, of those that a thing has in several, by their tags. */

/* A text, or one for each language, by its tag, such as { en: Hello, fr: Bonjour } */
export type ByLanguage = string | Record<string, string>

/* The one with the tag of the language, or else one for the same language
   elsewhere, such as en for en-GB, or else the first */
export function textIn(texts: Iterable<[string, string]>, language: string | null | undefined): string | undefined {
  const all = [...texts]
  const wanted = language?.toLowerCase()
  const [, found] = all.find(([tag]) => tag.toLowerCase() === wanted)
    ?? all.find(([tag]) => primary(tag) === primary(wanted ?? ''))
    ?? all[0] ?? []
  return found
}

/* The same, of texts as they are written */
export const writtenIn = (text: ByLanguage, language: string | null | undefined): string =>
  (typeof text === 'string' ? text : textIn(Object.entries(text), language) ?? '')

const primary = (tag: string) => tag.toLowerCase().split('-')[0]
