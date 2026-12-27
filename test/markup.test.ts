import assert from 'node:assert/strict'
import { test } from 'node:test'
import { attributes, html, join, optional, raw } from '../src/utils/markup.ts'

test('escapes values, and not markup', () => {
  assert.equal(String(html`<p>${`<b> & "it's"`}</p>`), '<p>&lt;b&gt; &amp; &quot;it&#39;s&quot;</p>')
  assert.equal(String(html`<p>${html`<b>${'<'}</b>`}${raw('<i>')}</p>`), '<p><b>&lt;</b><i></p>')
})

test('joins lists, and leaves out what has no text', () => {
  assert.equal(String(html`${['a', html`<br>`, null, undefined, true, false]}${0}`), 'a<br>0')
})

test('leaves out optional markup when a value is missing', () => {
  assert.equal(String(optional`<p>${'<'}, ${0}</p>`), '<p>&lt;, 0</p>')
  for (const missing of [null, undefined, false, '']) assert.equal(optional`<p>${'a'}${missing}</p>`, null)
})

test('writes attributes', () => {
  assert.equal(String(html`<a${attributes({ href: '/?a&b', hidden: true, open: false, id: null, class: '', items: [], position: 0 })}>`),
    '<a href="/?a&amp;b" hidden position="0">')
  assert.equal(String(html`<a${attributes({ items: [{ title: '"' }] })}>`),
    '<a items="[{&quot;title&quot;:&quot;\\&quot;&quot;}]">')
})

test('joins the values there are, and is null without any', () => {
  assert.equal(String(html`${join(['a & b', null, false, '', html`<i>c</i>`], ' · ')}`), 'a &amp; b · <i>c</i>')
  assert.equal(join([null, undefined, false], ', '), null)
})

test('refuses what it can only show in part', () => {
  assert.throws(() => html`${new Map([['en', 'One']]) as never}`, /use text/)
  assert.throws(() => html`${new Date() as never}`, /an object as a whole/)
  assert.equal(String(html`${new Set(['a', 'b'])}`), 'ab')
  assert.equal(optional`<p>${new Set<string>()}</p>`, null)
})
