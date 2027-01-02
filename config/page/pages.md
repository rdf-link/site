---
title: Pages
description: The pages that every site has, when pages are published, and what they can have and link to.
dateIssued: 2027-01-02
---

## Default pages

Every site has these pages, which are in this package's `src/default`:

| Address | Content |
| --- | --- |
| `/` | The first articles, series and documentation |
| `/articles` | Every article, newest first |
| `/authors` | Every author, with their articles, other pages and contributions |
| `/series` | Every series, with its pages |
| `/bookmarks` | The pages that a reader has bookmarked |
| `/404` | The page for missing addresses, with links to the homepage and articles |
| `/offline` | What the [web app](/files#web-app) shows for a page that it can't, without a connection |
| `/feed.xml` | Atom feed of the latest articles |
| `/robots.txt` | Rules for crawlers |
| `/sitemap.xml` | Every page, except those with `inSitemap: false`, as earlier versions have |

A page of your own at the same address, or for the same collection, replaces one. The last three have no Markdown, so they are entries of `data/page.yml`, by address, with what any page can have. An entry of yours replaces the properties that it sets, and one left empty removes the page, whichever it is. To have the feed, or the 404 page, at another address, add it there, and change the setting too:

```yaml
/feed.xml:
  title: News
  collection: [article, documentation]
/bookmarks:
```

`/robots.txt` says which crawlers may visit the site, by the names they go by:

```yaml
/robots.txt:
  disallowedUserAgent:
    - GPTBot
    - CCBot
```

Every crawler may, `"*"`, unless `allowedUserAgent` says which. Those with no rule are still allowed, so to allow only some, disallow the others:

```yaml
/robots.txt:
  allowedUserAgent: Googlebot
  disallowedUserAgent: "*"
```

The 404 and offline pages are never in lists, the feed, search or the sitemap, even those of your own, such as `page/404.md`. Give them `type: Page`, as each would be an `Article` otherwise.


## Publication

A page is published, unless it says otherwise:

```yaml
publishStartDate: 2027-03-01
publishEndDate: 2027-04-01T09:00Z
```

- `publishStartDate`: when it starts to be published, optional. By default, its `dateIssued`, if it has one.
- `publishEndDate`: when it stops, optional. A date without a time is the start of that day, in UTC, so this is the first day that the page isn't there.
- `isPublished`: `true` or `false`, whatever the dates, for a page that doesn't need any.

The dates are compared with the time of the build, so a page only appears, or goes, with the next build after them.


## Several languages

The `title`, `description` and `imageDescription` of the site, and those of pages, can have one text for each language, by its tag:

```yaml
title:
  en: Notes
  fr: Carnet
```

Each page shows its own and the site's in its `language`, or else in the same language elsewhere, such as `en` for `en-GB`, or else in the first. Lists of pages have the texts of each in its own language.


## Tags

The articles with a tag are at `/articles?tag=ink`, which each tag links to. Pages and references name theirs as text:

```yaml
tag: [Ink, Pens & paper]
```

Each tag is a thing of its own, whose identifier is made from its text: `ink`, and `pens-and-paper`. So `ink` and `Ink` are the same tag, with the title that the first page has. To say more of a tag, such as its title in other languages, describe it in a file, as `Tag: { source: data/tag.yml }` in `site.yml`:

```yaml
ink:
  title: { en: Ink, fr: Encre }
  description: What pens write with.
```

Pages can then name it by its identifier, or by any of its titles, and each page shows it in its own language.

In RDF, each is a `resource:Tag`, such as `urn:link:example:tag:ink`, which the Turtle of each page that has it describes. It is a `skos:Concept` too.


## References

A reference is to a page, on the site or elsewhere, such as those in the footer. Each is an entry of `data/reference.yml`, by name:

```yaml
schema-article:
  title: Article on Schema.org
  target: https://schema.org/Article
  tag: Vocabulary
  dateCreated: 2026-12-20
```

- `target`: a path, a full address, or `#` and an id for a place in the current page.
- `title`: optional for a page of the site, which has its own. It can be in several languages, like that of a page.
- `icon`, [`tag`](#tags) and `dateCreated`, when the reference was added: optional.
- `id`: the URN that identifies it, optional. By default, it is made from the [`urn` of the site](/configuration#identifiers) and its name, such as `urn:link:notes:reference:schema-article`.

A reference is not what it is to, so it has a URN rather than that address: its title and its date are its own. In RDF, it is an `InternalReference` or an `ExternalReference`, by where its target is.

The `related`, `citation`, `breadcrumb`, `changelog`, `isReplacedBy`, `authorLink` and navigation properties name pages, by identifier or address, references, by `link:` and their name, or [collections](/collections), by name:

```yaml
related:
  - styles
  - link:schema-article
```

A link has the title, and in the navigation the icon, of what is named: that of the reference, or of the page or collection itself. One to a collection leads to the page that shows it. A page comes before a collection with the same name. `breadcrumb` is the way to a page, in order, which can be any: pages have no hierarchy. It starts with the reference `home`.

Every site has these references, which an entry can change, or remove when left empty: `home`, `articles`, `authors`, `series`, `bookmarks`, `feed`, `top` and `mit-license`.


## Links in a page

A link in Markdown can name a page of the site, or a [reference](#references), instead of giving its address:

```markdown
See [the class][link:schema-article], [link:schema-article][] and [styles][].
```

- `[text][name]` has the text given, and `[name][]`, or `[][name]`, the title of what it leads to.
- A definition in the page itself, such as `[name]: https://example.org/`, comes first.
- `[name]` alone stays text.
- The build stops when nothing has the name. The text of a link to a page that is left out shows without a link.

The published Markdown ends with the address of each name, so that other tools can follow these links.


## Templates in a page

A line of Markdown can include a template, with options. `list` shows a collection, or series:

```markdown
{{ list event limit=3 }}
```

With `limit`, which is optional, it shows the first members, then a link to the collection's page, if there are more and it has one.

A template of your own works too: `{{ poster size=large }}` includes `template/poster.ts`, which gets the page, the view, and `{ size: 'large' }`. A name after that of the template is its `of`, such as `event` above.
