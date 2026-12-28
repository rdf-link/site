/* What differs between two texts, for a reader: the lines that changed, by their words, with a few of
   those around them. Lines left empty don't count. */

type Kind = 'same' | 'removed' | 'added'

export interface IPart {
  kind: Kind
  text: string
}

/* A line, whose parts differ when only some of its words changed, or null for the lines left out between two others */
export type Row = { kind: Kind | 'changed', parts: IPart[] } | null

/* How many lines show before and after one that changed */
const CONTEXT = 2

/* How much of their words two lines share for one to be the other, changed */
const ALIKE = 0.5

export function diffText(before: string, after: string): Row[] {
  const rows = diffItems(linesOf(before), linesOf(after))
  const paired: Exclude<Row, null>[] = []
  for (let start = 0; start < rows.length;) {
    if (rows[start]!.kind === 'same') paired.push(whole(rows[start++]!))
    else {
      const next = rows.findIndex(({ kind }, index) => index > start && kind === 'same')
      const end = next === -1 ? rows.length : next
      paired.push(...pair(rows.slice(start, end)))
      start = end
    }
  }
  const isShown = paired.map((_, index) => paired.slice(Math.max(0, index - CONTEXT), index + CONTEXT + 1).some(({ kind }) => kind !== 'same'))
  if (!isShown.includes(true)) return []
  return paired.flatMap((row, index): Row[] => (isShown[index] ? [row] : index === 0 || isShown[index - 1] ? [null] : []))
}

const linesOf = (text: string) => text.split(/\r?\n/).filter((line) => line.trim())

const wordsOf = (line: string) => line.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? []

const whole = ({ kind, text }: IPart) => ({ kind, parts: [{ kind, text }] })

/* Of lines removed and added in one place, each removed one with the next added one that is like it, in order */
function pair(changes: IPart[]): Exclude<Row, null>[] {
  /* The words of each are found once, as a line can be compared with many */
  const of = (wanted: Kind) => changes.filter(({ kind }) => kind === wanted).map((line) => ({ ...line, words: new Set(wordsOf(line.text).filter((word) => word.trim())) }))
  const added = of('added')
  const rows = of('removed').flatMap((line) => {
    const found = added.findIndex(({ words }) => likeness(line.words, words) >= ALIKE)
    if (found === -1) return [whole(line)]
    const [match, ...others] = added.splice(0, found + 1).reverse()
    return [...others.reverse().map(whole), { kind: 'changed' as const, parts: joined(diffItems(wordsOf(line.text), wordsOf(match!.text))) }]
  })
  return [...rows, ...added.map(whole)]
}

function likeness(one: Set<string>, other: Set<string>): number {
  let common = 0
  for (const word of one) if (other.has(word)) common++
  return (2 * common) / (one.size + other.size)
}

/* Words of one kind in a row are one part */
function joined(parts: IPart[]): IPart[] {
  const all: IPart[] = []
  for (const { kind, text } of parts) {
    const last = all.at(-1)
    if (last?.kind === kind) last.text += text
    else all.push({ kind, text })
  }
  return all
}

/* By the longest list of items that both have, in order. What is removed comes before what is added in its place */
function diffItems(before: string[], after: string[]): IPart[] {
  const differ = before.findIndex((item, index) => item !== after[index])
  const start = differ === -1 ? before.length : differ
  let end = 0
  while (end < Math.min(before.length, after.length) - start && before.at(-1 - end) === after.at(-1 - end)) end++
  const [a, b] = [before.slice(start, before.length - end), after.slice(start, after.length - end)]

  /* How many items the ends of both have in common, from each pair of places */
  const width = b.length + 1
  const common = new Uint32Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i * width + j] = a[i] === b[j] ? common[(i + 1) * width + j + 1]! + 1 : Math.max(common[(i + 1) * width + j]!, common[i * width + j + 1]!)
    }
  }

  const same = (items: string[]) => items.map((text): IPart => ({ kind: 'same', text }))
  const middle: IPart[] = []
  let [i, j] = [0, 0]
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      middle.push({ kind: 'same', text: a[i++]! })
      j++
    } else if (j === b.length || (i < a.length && common[(i + 1) * width + j]! >= common[i * width + j + 1]!)) middle.push({ kind: 'removed', text: a[i++]! })
    else middle.push({ kind: 'added', text: b[j++]! })
  }
  return [...same(before.slice(0, start)), ...middle, ...same(before.slice(before.length - end))]
}
