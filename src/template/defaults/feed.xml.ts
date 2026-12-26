/* The Atom feed: the latest 20 pages with a published date or an updated date,
   newest first by when they last changed. Its collection, in config.md, is
   the collections of pages it lists, and inFeed adds or removes a page whatever its type.
   It has the site's title, and its own description, or else the site's. */
import { lastChanged, timestamp, withTime } from '../../utils/date.ts'
import authorsNamed from '../../utils/authors.ts'
import { html, optional } from '../../utils/markup.ts'
import { list } from '../../utils/list.ts'
import { absoluteUrl } from '../../utils/url.ts'
import type { IAuthor, IPage, ISite } from '../../type/mod.ts'
import { pagesIn } from '../element/list.ts'

/* The defaults of feed in config.md */
export const FEED = {
  type: 'CollectionPage',
  url: '/feed.xml',
  title: 'Feed',
  collection: 'article',
  inFeed: false,
  inSearch: false,
  inSitemap: false,
} satisfies IPage

export default function feed(site: ISite, page: IPage) {
  // Defaults
  const members = new Set(list(page.collection).flatMap((name) => pagesIn(site, name)))
  const entries = site.pages
    .flatMap((member) => {
      const changed = lastChanged(member)
      return (member.inFeed ?? members.has(member)) && changed ? [{ member, changed }] : []
    })
    .sort((a, b) => timestamp(b.changed) - timestamp(a.changed))
    .slice(0, 20)
  const url = absoluteUrl(site.url, '/')
  const updated = entries[0] ? withTime(entries[0].changed) : new Date().toISOString()
  const authorNames = authorsNamed(site, site.author).map(({ authorName }) => authorName)

  // Template
  return html`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${url}</id>
  <title>${site.title}</title>
  <subtitle>${page.description ?? site.description}</subtitle>
  <link href="${url}" rel="alternate" type="text/html"/>
  <link href="${absoluteUrl(site.url, page.url)}" rel="self" type="application/atom+xml"/>
  <updated>${updated}</updated>
  ${(authorNames.length > 0 ? authorNames : [site.title]).map((name) => html`<author>
    <name>${name}</name>
  </author>`)}
  ${entries.map(({ member, changed }) => entry(site, member, changed))}
</feed>`
}

function entry(site: ISite, page: IPage, changed: string) {
  // Defaults
  const url = absoluteUrl(site.url, page.url)
  const published = page.dateIssued && withTime(page.dateIssued)

  // Template
  return html`<entry xml:lang="${page.language}">
    <id>${url}</id>
    <title>${page.title}</title>
    <link href="${url}" rel="alternate" type="text/html"/>
    ${optional`<published>${published}</published>`}
    <updated>${withTime(changed)}</updated>
    ${authorsNamed(site, page.author).map((author) => entryAuthor(site, author))}
    ${list(page.tag).map((tag) => html`<category term="${tag}"/>`)}
    ${optional`<summary>${page.description}</summary>`}
  </entry>`
}

function entryAuthor(site: ISite, author: IAuthor) {
  // Defaults
  const url = absoluteUrl(site.url, author.url)

  // Template
  return html`<author>
      <name>${author.authorName}</name>
      ${optional`<uri>${url}</uri>`}
    </author>`
}
