/* The Atom feed: the latest 20 pages with a published date or an updated date,
   newest first by when they last changed. Its collection, in data/page.yml, is
   the collections of pages it lists, and inFeed adds or removes a page whatever its type.
   It has the site's title, and its own description, or else the site's. */
import type { Author, FeedPage, Page } from '../../object/page/mod.ts'
import type { ResourceDate } from '../../object/resource/mod.ts'
import type { Site } from '../../object/site/mod.ts'
import { pagesOf, placeOf } from '../../site/mod.ts'
import { withTime } from '../../utils/date.ts'
import { textIn } from '../../utils/language.ts'
import { html, optional } from '../../utils/markup.ts'
import { authorsOf, lastChanged, tagsOf, titleOf } from '../../utils/order.ts'
import type { View } from '../../view/mod.ts'

export default function feed(page: Page, { site, types }: View) {
  // Defaults
  const members = new Set([...(page as FeedPage).collections].flatMap((collection) => types.members(collection)).map(({ value }) => value))
  const entries = pagesOf(site)
    .flatMap((member) => {
      const changed = lastChanged(member)
      return (member.inFeed ?? members.has(member.value)) && changed ? [{ member, changed }] : []
    })
    .sort((a, b) => b.changed.getTime() - a.changed.getTime())
    .slice(0, 20)
  const url = site.absolute('/')
  const title = textIn(site.title, page.languageTag)
  const updated = entries[0] ? withTime(entries[0].changed.text) : new Date().toISOString()
  const authorNames = authorsOf(site).map(({ name }) => name)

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
  ${entries.map(({ member, changed }) => entry(member, changed, site))}
</feed>`
}

function entry(page: Page, changed: ResourceDate, site: Site) {
  // Defaults
  const published = page.dateIssued && withTime(page.dateIssued.text)

  // Template
  return html`<entry xml:lang="${page.languageTag}">
    <id>${page.value}</id>
    <title>${titleOf(page)}</title>
    <link href="${page.value}" rel="alternate" type="text/html"/>
    ${optional`<published>${published}</published>`}
    <updated>${withTime(changed.text)}</updated>
    ${authorsOf(page).map((author) => person(author, site))}
    ${tagsOf(page).map(({ name }) => html`<category term="${name}"/>`)}
    ${optional`<summary>${textIn(page.description, page.languageTag)}</summary>`}
  </entry>`
}

function person(author: Author, site: Site) {
  // Defaults
  const place = placeOf(author, site)

  // Template
  return html`<author>
      <name>${author.name}</name>
      ${optional`<uri>${place && site.absolute(place)}</uri>`}
    </author>`
}
