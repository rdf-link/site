import assert from 'node:assert/strict'
import { test } from 'node:test'
import { plainText, renderMarkdown } from '../src/utils/markdown.ts'
import { outline } from '../src/utils/outline.ts'

test('gives headings ids: the one written, or one from their text', () => {
  assert.equal(renderMarkdown('## Dates & times {#dates}'), '<h2 id="dates">Dates &amp; times</h2>\n')
  assert.equal(renderMarkdown('## The `id`, again!'), '<h2 id="the-id-again">The <code>id</code>, again!</h2>\n')
  assert.match(renderMarkdown('## A\n\n## A'), /id="a"[\s\S]*id="a-1"/)
})

test('escapes code blocks', () => {
  assert.match(renderMarkdown('```html\n<b>\n```'), /class="language-html highlighter-rouge".*<code>&lt;b&gt;\n<\/code>/)
})

test('keeps the text of rendered Markdown', () => {
  assert.equal(plainText('<p>A <em>b</em> &amp; c.</p>\n<p>D</p>'), 'A b & c. D')
})

test('nests sections under the closest higher heading', () => {
  const content = renderMarkdown('# Title\n\n## A\n\n#### Deep\n\n### B\n\n## C & D\n\n##### Too deep')
  assert.deepEqual(outline(content, 2, 4), [
    { id: 'a', title: 'A', children: [
      { id: 'deep', title: 'Deep', children: [] },
      { id: 'b', title: 'B', children: [] },
    ] },
    { id: 'c--d', title: 'C & D', children: [] },
  ])
})

test('leaves out ignored elements, and an outline of one section', () => {
  const ignored = '<div data-toc-ignore><div><h2 id="x">X</h2></div><h2 id="y">Y</h2></div>'
  assert.deepEqual(outline(`<h2 id="a">A</h2>${ignored}<h2 id="b">B</h2>`, 2, 6).map(({ id }) => id), ['a', 'b'])
  assert.deepEqual(outline(`<h2 id="a">A</h2>${ignored}`, 2, 6), [])
})
