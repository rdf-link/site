/* Markdown to HTML, with footnotes, definition lists, and an id on every
   heading: the one written after it, as in ## Dates {#dates}, or one made from
   its text. A line such as {{ list article limit=5 }} shows a
   collection. */
import MarkdownIt, { type Token } from 'markdown-it'
import deflist from 'markdown-it-deflist'
import footnote from 'markdown-it-footnote'

/* A collection as a page's Markdown lists it, as in {{ list article limit=5 }} */
export interface IListReference {
  name: string
  /* The most members it shows: all, without it */
  limit?: number | undefined
}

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

/* Gives the markup of a list */
type ListRenderer = (reference: IListReference) => string

/* A line of its own. Without a renderer, it is text like any other */
markdown.block.ruler.before('paragraph', 'site_list', (state, line, _end, silent) => {
  if (!state.env?.list || state.sCount[line]! - state.blkIndent >= 4) return false
  const text = state.src.slice(state.bMarks[line]! + state.tShift[line]!, state.eMarks[line])
  const written = /^\{\{\s*list\s+(.*?)\s*\}\}\s*$/.exec(text)?.[1]
  if (!written) return false
  if (silent) return true
  const token = state.push('site_list', '', 0)
  token.content = written
  token.map = [line, line + 1]
  state.line = line + 1
  return true
}, { alt: ['paragraph', 'blockquote', 'list'] })
markdown.renderer.rules.site_list = (tokens, index, _options, env) => (env?.list as ListRenderer)(readReference(tokens[index]!.content).reference)

export const renderMarkdown = (text: string, list?: ListRenderer) => markdown.render(text, { list })

/* A collection's name, then its options, and those that are not options */
function readReference(written: string): { reference: IListReference, wrong: string[] } {
  const [name = '', ...options] = written.split(/\s+/)
  const isLimit = (option: string) => /^limit=[1-9]\d*$/.test(option)
  const limit = options.find(isLimit)?.slice('limit='.length)
  return { reference: { name, limit: limit ? Number(limit) : undefined }, wrong: options.filter((option) => !isLimit(option)) }
}

/* The lists that Markdown shows, as written and as read */
export const listReferences = (text: string) => markdown.parse(text, { list: () => '' })
  .filter(({ type }) => type === 'site_list').map(({ content }) => ({ written: content, ...readReference(content) }))

/* The text of rendered Markdown: the ends of blocks become spaces */
export function plainText(content: string): string {
  return markdown.utils.unescapeAll(content
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}
