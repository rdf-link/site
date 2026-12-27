/* The Atom feed: the latest 20 pages with a published date or an updated date,
   newest first by when they last changed. Its collection, in feed in config.yml, is
   the collections of pages it lists, and inFeed adds or removes a page whatever its type.
   It has the site's title, and its own description, or else the site's. */
import type { Author, FeedPage, Page, PageDate } from '@rdf-link/object/page'
import type { Website } from '../../object/mod.ts'
import { withTime } from '../../utils/date.ts'
import { textIn } from '../../utils/language.ts'
import { html, optional } from '../../utils/markup.ts'
import { byName, lastChanged, titleOf } from '../../utils/order.ts'
import { tagsOf } from '../element/tags.ts'

export default function feed(site: Website, page: FeedPage) {
  // Defaults
  const members = new Set([...page.collections].flatMap((collection) => site.members(collection)).map(({ value }) => value))
  const entries = [...site.pages]
    .flatMap((member) => {
      const changed = lastChanged(member)
      return (member.inFeed ?? members.has(member.value)) && changed ? [{ member, changed }] : []
    })
    .sort((a, b) => b.changed.getTime() - a.changed.getTime())
    .slice(0, 20)
  const url = site.absolute('/')
  const title = textIn(site.title, page.languageTag)
  const updated = entries[0] ? withTime(entries[0].changed.text) : new Date().toISOString()
  const authorNames = [...site.authors].sort(byName).map(({ name }) => name)

  // Template
  return html`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${url}</id>
  <title>${title}</title>
  <subtitle>${textIn(page.description, page.languageTag) ?? textIn(site.description, page.languageTag)}</subtitle>
  <link href="${url}" rel="alternate" type="text/html"/>
  <link href="${page.value}" rel="self" type="application/atom+xml"/>
  <updated>${updated}</updated>
  ${(authorNames.length > 0 ? authorNames : [title]).map((name) => html`<author>
    <name>${name}</name>
  </author>`)}
  ${entries.map(({ member, changed }) => entry(site, member, changed))}
</feed>`
}

function entry(site: Website, page: Page, changed: PageDate) {
  // Defaults
  const published = page.dateIssued && withTime(page.dateIssued.text)

  // Template
  return html`<entry xml:lang="${page.languageTag}">
    <id>${page.value}</id>
    <title>${titleOf(page)}</title>
    <link href="${page.value}" rel="alternate" type="text/html"/>
    ${optional`<published>${published}</published>`}
    <updated>${withTime(changed.text)}</updated>
    ${[...page.authors].sort(byName).map((author) => entryAuthor(site, author))}
    ${tagsOf(page).map((tag) => html`<category term="${tag}"/>`)}
    ${optional`<summary>${textIn(page.description, page.languageTag)}</summary>`}
  </entry>`
}

function entryAuthor(site: Website, author: Author) {
  // Template
  return html`<author>
      <name>${author.name}</name>
      ${site.placeOf(author) && html`<uri>${author.value}</uri>`}
    </author>`
}
