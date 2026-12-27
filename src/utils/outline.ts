/* The sections of a page's rendered content, from its headings between two
   levels, for the table of contents: a list of { id, title, children }, where
   children is a list of the same, for its subsections. Each heading goes under
   the closest heading of a higher level before it.

   Headings without an id, or inside an element with a data-toc-ignore
   attribute, such as rendered examples, are left out. With fewer than two
   sections there is nothing to navigate, and the list is empty. */
import { plainText } from './markdown.ts'
import type { ISection } from './component.ts'

export function outline(content: string, minLevel: number, maxLevel: number): ISection[] {
  const root: ISection[] = []
  const stack = [{ level: 0, children: root }]
  for (const { level, id, title } of headings(content)) {
    if (level < minLevel || level > maxLevel) continue
    /* Never empty, as the first is above every heading */
    while (stack.at(-1)!.level >= level) stack.pop()
    const section: ISection = { id, title, children: [] }
    stack.at(-1)!.children.push(section)
    stack.push({ level, children: section.children })
  }
  return root.length < 2 ? [] : root
}

function* headings(content: string): Generator<{ level: number, id: string, title: string }> {
  /* The element being ignored, and how many of the same name are open in it */
  let ignored: string | null = null
  let depth = 0
  for (const match of content.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const [tag, closing, element = '', attributes = ''] = match
    const name = element.toLowerCase()
    if (ignored) {
      if (name === ignored) depth += closing ? -1 : 1
      if (depth === 0) ignored = null
      continue
    }
    if (closing) continue
    if (/\sdata-toc-ignore\b/.test(attributes)) {
      ignored = name
      depth = 1
      continue
    }
    const id = /\sid="([^"]+)"/.exec(attributes)?.[1]
    if (!/^h[1-6]$/.test(name) || !id) continue
    const start = match.index + tag.length
    const end = content.indexOf(`</${name}>`, start)
    yield { level: Number(name[1]), id, title: plainText(content.slice(start, end)) }
  }
}
