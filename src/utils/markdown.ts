/* Markdown to HTML, with footnotes, definition lists, and an id on every
   heading: the one written after it, as in ## Dates {#dates}, or one made from
   its text. A line such as {{ list article limit=5 }} includes a
   template, by its name, and a link can name a reference, or a page, of the site rather than give its
   address: [text][name], or [name][], or [][name], for its own title. */
import MarkdownIt, { type Token } from 'markdown-it'
import deflist from 'markdown-it-deflist'
import footnote from 'markdown-it-footnote'

/* What a line has after the name of a template: limit=5 is one by its name, and a word alone is
   what it is of */
export type IOptions = Record<string, string | undefined>

const markdown = new MarkdownIt({ html: true, typographer: true })
  .use(deflist)
  .use(footnote)

const { escapeHtml } = markdown.utils

markdown.core.ruler.push('heading_ids', (state) => {
  const used = new Set<string>()
  state.tokens.forEach((token, index) => {
    if (token.type !== 'heading_open') return
    const children = state.tokens[index + 1]?.children ?? []
    const last = children.at(-1)
    const written = last?.type === 'text' ? /\s*\{#([\w-]+)\}\s*$/.exec(last.content) : null
    if (last && written) last.content = last.content.slice(0, written.index)
    const text = children.filter(({ type }) => type === 'text' || type === 'code_inline').map(({ content }) => content).join('')
    const base = written?.[1] ?? slug(text)
    let id = base
    for (let count = 1; used.has(id); count++) id = `${base}-${count}`
    used.add(id)
    token.attrSet('id', id)
  })
})

function slug(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/ /g, '-') || 'section'
}

/* The markup that the stylesheets expect around code blocks */
function codeBlock(tokens: Token[], index: number): string {
  const { content, info } = tokens[index]!
  const language = info.trim().split(/\s+/)[0] || 'plaintext'
  return `<div class="language-${escapeHtml(language)} highlighter-rouge"><div class="highlight"><pre class="code"><code>${escapeHtml(content)}</code></pre></div></div>\n`
}
markdown.renderer.rules.fence = codeBlock
markdown.renderer.rules.code_block = codeBlock

/* 1 rather than [1] */
markdown.renderer.rules.footnote_caption = (tokens, index) => {
  const { id, subId } = tokens[index]!.meta as { id: number, subId: number }
  return subId > 0 ? `${id + 1}:${subId}` : String(id + 1)
}
markdown.renderer.rules.footnote_block_open = () => '<section class="footnotes" role="doc-endnotes" aria-label="Footnotes">\n<ol>\n'
markdown.renderer.rules.footnote_block_close = () => '</ol>\n</section>\n'

/* Gives the markup of a template */
type Include = (name: string, options: IOptions) => string

/* A line of its own. Without a way to include one, it is text like any other */
markdown.block.ruler.before('paragraph', 'site_include', (state, line, _end, silent) => {
  if (!state.env?.include || state.sCount[line]! - state.blkIndent >= 4) return false
  const text = state.src.slice(state.bMarks[line]! + state.tShift[line]!, state.eMarks[line])
  const written = /^\{\{\s*([a-z][a-z0-9-]*(?:\s+.*?)?)\s*\}\}\s*$/.exec(text)?.[1]
  if (!written) return false
  if (silent) return true
  const token = state.push('site_include', '', 0)
  token.content = written
  token.map = [line, line + 1]
  state.line = line + 1
  return true
}, { alt: ['paragraph', 'blockquote', 'list'] })
markdown.renderer.rules.site_include = (tokens, index, _options, env) => {
  const [name = '', ...options] = tokens[index]!.content.split(/\s+/)
  return (env!.include as Include)(name, Object.fromEntries(options.map((option) => {
    const [key, value] = option.split('=')
    return value === undefined ? ['of', key] : [key, value]
  })))
}

/* What a name leads to, for a link: its address, and its title */
export interface ILinkTarget {
  title: string
  url: string
}

/* Finds it, or gives nothing for one that the site leaves out, whose text shows without a link */
type Refer = (name: string, written: string) => ILinkTarget | undefined

/* A link that names what it leads to. One that the text defines itself, as in [name]: /address, is
   for the rule of Markdown itself, as is ![an image][name], and [name] alone stays text. Without a way
   to find them, it is text like any other */
markdown.inline.ruler.before('link', 'site_reference', (state, silent) => {
  const refer = state.env?.refer as Refer | undefined
  const { pos: start, posMax, src } = state
  if (!refer || src[start] !== '[' || (src[start - 1] === '!' && src[start - 2] !== '\\')) return false
  const labelEnd = state.md.helpers.parseLinkLabel(state, start, true)
  const written = labelEnd < 0 ? null : /^\]\[([^\s[\]^][^\s[\]]*)?\]/.exec(src.slice(labelEnd, posMax))
  if (!written) return false
  const label = src.slice(start + 1, labelEnd)
  const name = written[1] ?? label
  if (/[\s^]/.test(name) || state.env.references?.[markdown.utils.normalizeReference(name)]) return false
  const end = labelEnd + written[0].length
  if (!silent) {
    const target = refer(name, src.slice(start, end))
    if (target) state.push('link_open', 'a', 1).attrs = [['href', target.url]]
    if (!written[1] || !label) state.push('text', '', 0).content = target?.title ?? name
    else {
      state.pos = start + 1
      state.posMax = labelEnd
      state.linkLevel++
      state.md.inline.tokenize(state)
      state.linkLevel--
    }
    if (target) state.push('link_close', 'a', -1)
  }
  state.pos = end
  state.posMax = posMax
  return true
})

/* What isn't trusted has its HTML shown as text */
export const renderMarkdown = (text: string, { include, isTrusted = true, refer }: { include?: Include, isTrusted?: boolean, refer?: Refer } = {}) => markdown.set({ html: isTrusted }).render(text, { include, refer })

/* The names of what its links lead to */
export function referencesIn(text: string): string[] {
  const found = new Set<string>()
  markdown.set({ html: true }).render(text, { include: () => '', refer: (name: string) => void found.add(name) })
  return [...found]
}

/* The text of rendered Markdown: the ends of blocks become spaces */
export function plainText(content: string): string {
  return markdown.utils.unescapeAll(content
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}
