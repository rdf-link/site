/* The tags of a site. Each is a thing of its own, which a page names by its title, in any language, or by its
   identifier. One that no data describes is made from what the pages call it, such as Ink. */
import { list } from '../utils/list.ts'
import { isObject } from '../utils/object.ts'
import { slug } from '../utils/words.ts'
import type { IEntries, IEntry } from './entries.ts'

/* The language is that of the texts that don't say theirs. Texts with the same identifier, such as ink and Ink, are one tag */
export function withTags(all: IEntries, language: unknown): IEntries {
  const { entries, names, types } = all
  const type = types.get('Tag')!
  const tags = new Map<string, IEntry>()
  for (const entry of entries.filter((one) => one.type.is('Tag'))) {
    const { name, values: { title } } = entry
    for (const text of [name, ...(isObject(title) ? Object.values(title) : list(title))]) if (!tags.has(slug(String(text)))) tags.set(slug(String(text)), entry)
  }
  const made = new Map<string, IEntry>()
  for (const { file, level, type: { properties }, values } of entries) {
    if (!properties.get('tag')?.classes.includes('Tag')) continue
    /* What isn't text is a mistake, which is found later */
    for (const text of list(values.tag).filter((one) => typeof one === 'string')) {
      const name = slug(text)
      const described = tags.get(name)
      const tag = described ?? made.get(name) ?? { id: names.idOf(name, 'Tag'), type, file, name, values: { title: {} }, written: {}, level }
      if (!described) {
        made.set(name, tag)
        /* As the first page in each language has it */
        const title = tag.values.title as Record<string, string>
        title[String(values.language ?? language ?? 'und')] ??= text
      }
      names.add(type, text, {}, tag.id)
    }
  }
  return made.size > 0 ? { ...all, entries: [...entries, ...made.values()] } : all
}
