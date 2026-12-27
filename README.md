# Site

[![npm version](https://img.shields.io/npm/v/@rdf-link/site)](https://www.npmjs.com/package/@rdf-link/site)
[![CI](https://github.com/rdf-link/site/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rdf-link/site/actions/workflows/ci.yml?query=branch%3Amain)
[![MIT license](https://img.shields.io/npm/l/@rdf-link/site)](https://github.com/rdf-link/site/blob/main/LICENSE)

Builds a website from a folder of Markdown pages and data, described with the RDF Link page and site ontologies.

## Use

```bash
# Build the website in content, to public
site build

# Serve it at http://localhost:8080, and build it again and reload open pages on changes
site serve

# With other folders
site build path/to/content path/to/public
```

Pages with `published: false` are left out, as are those with a `dateIssued` in the future. To include the latter, add `--mode dev`.


## Configuration

A site's configuration is the front matter of its `config.md`. Only `url` is needed, as the other properties are optional or have defaults, in this package's `src/config/config.yml`:

| Property | Default |
| --- | --- |
| `title`, `description` | Placeholders, to replace |
| `themeColor` | `rgb(28, 63, 73)`, the background of the package's own stylesheet |
| `favicon` | `/icon/favicon.svg`, the package's own icon, in white on a circle of the `themeColor` |
| `stylesheet` | `/css/styles.css`, the package's own |
| `searchFilter` | `type`, `author`, `series` and `tag` |
| `feed`, `notFoundPage`, `robots` | The properties of these pages |

A property of your own replaces the default. For the three pages, it's each of their properties, so `feed: { title: News }` keeps the others. A property left empty has no value: `description:` for no description, or `feed:` for no feed. `title` and `notFoundPage` can't be removed.

To add stylesheets, list the package's too:

```yaml
stylesheet:
  - /css/styles.css
  - /css/own.css
```

The search window can filter pages by `author`, `dateIssued`, `dateModified`, `priorVersion`, `series`, `status`, `tag`, `type` and `version`. List those to show, in order, or give each a name of your own. One left empty keeps its default, in `src/config/search-filter.yml`:

```yaml
searchFilter:
  type: Kind
  dateIssued:
```

With `searchFilter:` alone, there are none.

The feed and `robots.txt` are pages of types of their own, `FeedPage` and `RobotsPage`, with what any page can have. The `collection` of the feed can have several, and `robots` says which crawlers may visit the site, by the names they go by:

```yaml
robots:
  disallowedUserAgent:
    - GPTBot
    - CCBot
```

Every crawler may, `"*"`, unless `allowedUserAgent` says which. Those with no rule are still allowed, so to allow only some, disallow the others:

```yaml
robots:
  allowedUserAgent: Googlebot
  disallowedUserAgent: "*"
```


## Several languages

The `title`, `description` and `imageDescription` of the site, and those of pages, can have one text for each language, by its tag:

```yaml
title:
  en: Notes
  fr: Carnet
```

Each page shows its own and the site's in its `language`, or else in the same language elsewhere, such as `en` for `en-GB`, or else in the first. Lists of pages have the texts of each in its own language.


## Files

Files in the `asset` folder, such as images, are published as they are, at the same addresses: `asset/img/photo.jpg` is `/img/photo.jpg`. Unlike a page, a file has one format, which its extension says. `src/config/format.yml` has the formats, each with its media type and extensions. A file with any other extension is published too, without a format.

The build stops when a property, such as `image`, `script` or an `icon` in `data/link.yml`, names a file of the site that isn't there. It doesn't check files on other sites, or those that Markdown shows.

Templates get them as `site.assets`, each with its `url` and `format`.


## Formats of pages

A page is available as HTML, and as Markdown and Turtle too when its `format` says so, by extension. `defaults` in `config.md` can say it for every page, or for those of a type:

```yaml
defaults:
  - format: [html, md, ttl]
```

`/articles` is then published as `articles.html` and `articles.ttl`, and the HTML links to the other. A server that can negotiate chooses between them for `/articles`, by the `Accept` header of the request, as `site serve` does. One that only serves files, such as GitHub Pages, has HTML there, and Turtle at `/articles.ttl`.

The colophon of an article lists its formats, with links to their files.

The Markdown is the page's file as written, comments in its front matter included, at the page's address: `page/one.md` is at `/one.md`. The Turtle links to it with `page:content`. A page without a file, such as a default one, has no Markdown.

The Turtle describes the page in the terms of the ontologies, with what has its address there, such as the authors on `/authors`. That of the homepage describes the site, with its files and links. It has every property of a page, even those that the HTML doesn't show, such as its `status`, but not its text.

The 404 page and `/bookmarks` are only HTML, and the feed and `robots.txt` have a single format, which their address says.


## Default pages

Every site has these pages, without a Markdown file for them:

| Address | Content | Change or remove |
| --- | --- | --- |
| `/` | The site's description, and its first articles, series and documentation | A page with `url: /` |
| `/articles` | Every article, newest first | A page for the collection `article` |
| `/authors` | Every author, with their articles, other pages and contributions | A page for the collection `author` |
| `/series` | Every series, with its pages | A page for the collection `page-series` |
| `/bookmarks` | The pages that a reader has bookmarked | |
| `/404` | The page for missing addresses | `notFoundPage` in `config.md` |
| `/feed.xml` | Atom feed of the latest articles | `feed` in `config.md` |
| `/robots.txt` | Rules for crawlers | `robots` in `config.md` |
| `/sitemap.xml` | Every page, except those with `inSitemap: false` | |

Those in `config.md` change the properties of their page, and remove it with `published: false`. A page of your own replaces the others, such as `page/articles.md` for `/articles`, and with `published: false` there is none.


## Collections

A collection is a set of things of one class, such as the articles, authors or events of a site. It isn't a page, but pages can show it.

Every site has these:

| Name | Members | Default page |
| --- | --- | --- |
| `article` | Pages of type `Article`, newest first | `/articles` |
| `author` | `data/author.yml` | `/authors` |
| `documentation` | Pages of type `Documentation`, newest first | |
| `link` | `data/link.yml`, without what it changes in the default links | |
| `page-series` | `data/page-series.yml` | `/series` |

A series is a collection too, of pages picked by hand and in order. Series and collections can't have the same name.


### Authors

Each is an entry of `data/author.yml`, by name:

```yaml
ada:
  authorName: Ada Lovelace
  authorPicture: /img/ada.jpg
  authorBio: Wrote the first *program*.
  authorLink: ada-orcid
```

Only `authorName` is needed. `authorLink` is one or more links: names of entries in `data/link.yml`, or addresses of pages on the site.

What an author is the author of, `authorOf`, is worked out from the pages, so it isn't written: those that name them in `author`, which can have several, and those with a `contribution` of theirs, such as `contribution: { author: ada, description: Review }`.


### Your own collections

Add them to `data/collection.yml`, which is optional, each by its name:

```yaml
event:
  title: Events
  memberType: Event
```

- `title`: what it is called.
- `memberType`: the class of its members: one of [your own types](#your-own-types), or the full address of any other, such as `https://schema.org/Place`; or, for another collection of what a site has already, `Article`, `Author`, `CollectionPage`, `Documentation`, `Link`, `Page` or `PageSeries`. Pages are those of exactly that type.
- `description`: optional.

The members of a collection of [your own type of page](#your-own-types-of-page) are those pages. With another type of your own, or a full address, its members are in the data file with its name, here `data/event.yml`, in order:

```yaml
launch:
  title: Launch
  description: Where it all begins.
  url: https://example.org/launch
  startDate: 2027-03-04T18:00:00Z
  location: London
```

Only `title` is needed, with the properties of its type that have a `minCount`. Without a type of your own, `title`, `description` and `url` are all it can have.

An entry for one of the default collections changes its title or description, and one left empty removes it.


### Your own types

Declare each in a file of the `type` folder, which is optional. Its name is that of the file: `Event` for `type/event.yml`, or `MusicEvent` for `type/music-event.yml`:

```yaml
class: https://schema.org/Event
property:
  startDate:
    path: https://schema.org/startDate
    datatype: Date
    minCount: 1
    maxCount: 1
  location:
    path: https://schema.org/location
    datatype: Text
    maxCount: 1
```

- `class`: the full address of the class.
- `subClassOf`: `Page`, for a [type of page](#your-own-types-of-page), optional.
- `property`: its properties, by name, in the order they show, optional. Every type of data has `title`, `description` and `url` already. Each has:
  - `path`: its full address.
  - `datatype`: `Boolean`, `Date`, `File`, `Integer`, `Markdown`, `Number`, `Text` or `Url`. `File` is the address of a file, such as `/img/photo.jpg`.
  - `class`: instead of a `datatype`, `Page` if its values are pages of the site, by their addresses.
  - `minCount`: the fewest values it can have, optional. By default, none: with `1`, every entry needs it.
  - `maxCount`: the most values it can have, optional. By default, any number, as a list, or alone if there is one. With `1`, it is never a list.
  - `label`: what it is called, such as `start date`, which shows with a capital letter, optional. By default, it is the property's name in words.

The types that every site has are declared in the same way, in this package's `src/data`: `Site`, for `config.md`, `Page`, for front matter, `PageContribution`, `FeedPage`, `RobotsPage`, `File`, `Format`, `Author`, `Documentation`, `Link`, `PageSeries`, `NodeShape` and `PropertyShape`. They have only the properties they declare. They also use keys that your own types can't have:

- `class`: `Author`, `Collection` or `Link` too. A `Link` is a page of the site, or an entry of `data/link.yml`.
- `node`: the type of values written in place, such as `PageContribution`, or `property`, for their properties when no type has them.
- `inversePath`: instead of a `path`, for a property that is worked out from what refers to the thing, so never written.
- `uniqueLang`: `true` for one value at most in each language, with the `datatype` `LangString`, for text in a language.
- `in`, `pattern`, `minInclusive` and `maxInclusive`: what values can be, with a `message` that says it in words.

A type says what its entries must have, as a shape does in [SHACL](https://www.w3.org/TR/shacl/), so these keys are SHACL's terms. `NodeShape` declares the keys of a type, and `PropertyShape` those of a property, each with its address as its `path`: `minCount` is `http://www.w3.org/ns/shacl#minCount`. All have the name of their term, except:

| Key | Term |
|---|---|
| `class`, of a type | `sh:targetClass` |
| `subClassOf` | `rdfs:subClassOf` |
| `label` | `sh:name` |

The build stops on entries that don't have the properties of their type. The page of the collection has its members in its structured data, with these addresses.

Lists show an entry's title and description, then its other properties. To show it another way, add a template with the name of its type, such as `template/event.ts`. It gets the entry, and what it needs to write HTML, and returns what goes in the list item:

```ts
export default ({ title, startDate, location }, { html, join, time, formatDay }) =>
  html`<strong>${title}</strong> ${join([time(startDate, formatDay), location], ', ')}`
```

`html` escapes the values in it. The others are `list`, `optional`, `raw`, `formatDate`, `renderMarkdown`, `site` and `page`. A template is code, which runs when the site is built.


### Your own types of page

A page is an `Article` unless its front matter has another `type`: `CollectionPage`, `Documentation`, `Page`, or one of your own, which is a `Page` with what you declare. For `type/recipe.yml`:

```yaml
class: https://schema.org/Recipe
subClassOf: Page
property:
  recipeYield:
    path: https://schema.org/recipeYield
    datatype: Text
    label: servings
    maxCount: 1
```

A page with `type: Recipe` can then have a `recipeYield` in its front matter, with all that any page can have, which a type can't declare again. `defaults` in `config.md` can have `pageType: Recipe`, and a collection `memberType: Recipe`.

The page shows its Markdown, then these properties. A template, such as `template/recipe.ts`, replaces both: it gets the page, with its rendered Markdown as `content`. With `list`, it can show collections, or series, each with a limit, which is optional:

```ts
export default ({ content }, { html, list }) => html`${content}
  <h2 id="events">Events</h2>
  ${list('event', 3)}`
```


### Collection pages

A Markdown page of type `CollectionPage` shows the collection, or series, that it names, after its own text:

```yaml
type: CollectionPage
title: Events
url: /events
collection: event
pageSize: 20
```

With `pageSize`, which is optional, it shows that many members at a time.


### Lists in a page

Any Markdown page can list a collection, or series, with a line such as:

```markdown
{{ list event limit=3 }}
```

With `limit`, which is optional, it shows the first members, then a link to the collection's page, if there are more and it has one.


## Architecture

- `ontology`: terms used to describe a website and its pages.
- `src`: source of the package.
- `test`: tests of the package.
- `dist`: compiled package (not committed).

In `src`:

- `build`: writes the website, and serves it locally.
- `template`: renders the website's files.
  - `layout`: HTML document around every page.
  - `page`: content of each type of page.
  - `defaults`: pages that every site has, with their default properties: homepage, articles, authors, series, bookmarks and sitemap, and the 404 page, feed and `robots.txt`, whose properties are in `config`. `link.ts` has the links that every site has, `icon.ts` their icons, `favicon.ts` the default favicon, and `collection.ts` its collections.
  - `element`: smaller parts of layouts and pages. `list.ts` has the classes that collections can have as members, each with the template of one, and `entry.ts` shows those of a site's own types.
- `content`: reads the website's `content` and checks it.
- `config`: the default configuration of every site, in a YAML file written like a site's `config.md`, the filters that search can have, and the formats of files.
- `data`: the types that every site has, each declared in a YAML file, with the site itself and what any page has. `Article` and `CollectionPage` are in `template` instead.
- `utils`: shared functions for dates, lists, Markdown, markup and URLs.
- `component`: web components, which run in the browser.
- `style`: stylesheets, combined into one.
- `type`: shared TypeScript types.

`build`, `content`, `template`, `config`, `data` and `utils` are modules: each has a `mod.ts` with its exports, and only depends on those after it. `type` is too, and any of them can use it.


## Container

```bash
# Build (rebuild if Containerfile or package.json changes)
docker build --file Containerfile --tag site .

# Test
docker run --rm --volume "$PWD":/dist site test

# Serve the website of a sibling folder, such as notes
# http://localhost:8080
# Watch changes to its content or to src
docker run --rm --interactive --tty --publish 8080:8080 --volume "$PWD":/dist --volume "$PWD/../notes":/notes site start -- /notes/content /notes/public
```


## License

This package is released under the [MIT License](LICENSE).

Copyright © 2026 Matthieu Bosquet.
