/* A Markdown file's front matter, the Markdown that follows, or all of it without any */
export function splitFrontMatter(text: string): { frontMatter: string | undefined, body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  return { frontMatter: match?.[1], body: text.slice(match?.[0].length ?? 0) }
}
