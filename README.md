# Site

[![npm version](https://img.shields.io/npm/v/@rdf-link/site)](https://www.npmjs.com/package/@rdf-link/site)
[![CI](https://github.com/rdf-link/site/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rdf-link/site/actions/workflows/ci.yml?query=branch%3Amain)
[![MIT license](https://img.shields.io/npm/l/@rdf-link/site)](https://github.com/rdf-link/site/blob/main/LICENSE)

Builds a website from a folder of Markdown pages and data, described with the RDF Link [ontologies](https://github.com/rdf-link/ontology).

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

A site's configuration is its `config.yml`. Only `url` is needed, as the other properties are optional or have defaults, in this package's `src/config/config.yml`:

| Property | Default |
| --- | --- |
| `title`, `description` | Placeholders, to replace |
| `themeColor` | `rgb(28, 63, 73)`, the background of the package's own stylesheet |
| `favicon` | `/icon/favicon.svg`, the package's own icon, in white on a circle of the `themeColor` |
| `stylesheet` | `/css/styles.css`, the package's own |
| `searchFilter` | `type`, `author`, `series` and `tag` |
| `feed`, `robots` | The properties of these pages |

A property of your own replaces the default. For the two pages, it's each of their properties, so `feed: { title: News }` keeps the others. A property left empty has no value: `description:` for no description, or `feed:` for no feed. `title` can't be removed.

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


### Page defaults

`pageDefaults` has what pages have when they don't set it: any property of a page, but its `title`, `type` and `url`. `override` replaces them for some pages:

```yaml
pageDefaults:
  language: en-GB
  status: Draft
  override:
    - targetClass: [Article, Documentation]
      outlineMinLevel: 2
    - targetNode: /authors
      status: Stable
```

Each override says which pages it is for, with one or both of these, which are the terms of [SHACL](https://www.w3.org/TR/shacl/#targets) for what a shape applies to:

- `targetClass`: types of page, by name, your own included. `CollectionPage` includes the feed, as it is one too.
- `targetNode`: single pages, by address, even those that have no file.

A page has the first value there is, of:

1. What it sets itself, in its front matter, or in `feed` or `robots`.
1. An override for its address.
1. For a [default page](#default-pages), what this package sets, such as its description.
1. An override for its type.
1. `pageDefaults` itself.

A property left empty counts as set, so it turns off what comes after. The order of overrides doesn't matter: the build stops if two for the same target set the same property.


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

An icon shows the part of its file with the id `root`, so an SVG image that is one needs `id="root"` on its `svg` element.

Templates get them as `site.assets`, each with its `url` and `format`.


## Formats of pages

A page is available as HTML, and as Markdown and Turtle too when its `format` says so, by extension. [`pageDefaults`](#page-defaults) can say it for every page, or for some:

```yaml
pageDefaults:
  format: [html, md, ttl]
```

`/articles` is then published as `articles.html` and `articles.ttl`, and the HTML links to the other. A server that can negotiate chooses between them for `/articles`, by the `Accept` header of the request, as `site serve` does. One that only serves files, such as GitHub Pages, has HTML there, and Turtle at `/articles.ttl`.

The colophon of an article lists its formats, with links to their files.

The Markdown is the page's file, at the page's address: `page/one.md` is at `/one.md`. Its front matter is as written, comments included, followed by the properties that the page has from elsewhere: its `type` and `url`, its `pageDefaults`, and its `series`, by the names in `data/page-series.yml`. The Turtle links to it with `page:content`. A page without a file, such as a default one, has no Markdown.

The Turtle describes the page in the terms of the ontologies, with what has its address there, such as the authors on `/authors`, or a collection and its members on its page. That of the homepage describes the site, with its files and links. A link to a page of the site has an address of its own, such as `/#link-home`, as its title and icon are not the page's. It has every property of a page, even those that the HTML doesn't show, such as its `status`, but not its text.

A site with any Turtle also has `/shapes.ttl`: the [SHACL](https://www.w3.org/TR/shacl/) shapes of its own types, which import the [published ones](https://github.com/rdf-link/shapes) for files, pages and sites. Each Turtle file links to it with `sh:shapesGraph`. The build checks the site against them all, whatever its formats. Pages refer to things that other pages describe, such as their authors, so a validator needs the Turtle of the whole site together. No page with Turtle can have the address `/shapes`.

The default 404 page and `/bookmarks` are only HTML, and the feed and `robots.txt` have a single format, which their address says.


## Default pages

Every site has these pages, without a Markdown file for them:

| Address | Content | Change or remove |
| --- | --- | --- |
| `/` | The site's description, and its first articles, series and documentation | A page with `url: /` |
| `/articles` | Every article, newest first | A page for the collection `article` |
| `/authors` | Every author, with their articles, other pages and contributions | A page for the collection `author` |
| `/series` | Every series, with its pages | A page for the collection `page-series` |
| `/bookmarks` | The pages that a reader has bookmarked | |
| `/404` | The page for missing addresses, with links to the homepage and articles | A page with `url: /404` |
| `/feed.xml` | Atom feed of the latest articles | `feed` in `config.yml` |
| `/robots.txt` | Rules for crawlers | `robots` in `config.yml` |
| `/sitemap.xml` | Every page, except those with `inSitemap: false` | |

Those in `config.yml` change the properties of their page, and remove it with `published: false`. A page of your own replaces the others, such as `page/articles.md` for `/articles`, and with `published: false` there is none.

The 404 page is never in lists, the feed, search or the sitemap, even one of your own, such as `page/404.md`. Give it `type: Page`, as it would be an `Article` otherwise.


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

The types that every site has are declared in the same way, in this package's `src/shape`, in TypeScript: `Site`, for `config.yml`, `PageDefaults`, `Page`, for front matter, `PageContribution`, `FeedPage`, `RobotsPage`, `File`, `Format`, `Author`, `Collection`, `Documentation`, `Link`, `PageSeries`, `NodeShape` and `PropertyShape`. They have only the properties they declare. They also use keys that your own types can't have:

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
export default ({ title, startDate, location }, { html, join, text, time, formatDay }) =>
  html`<strong>${text(title)}</strong> ${join([time(startDate, formatDay), location], ', ')}`
```

The second argument has:

- `html`, which escapes the values in it, and `optional`, the same, but nothing when a value is missing.
- `join`, for the values there are, with a separator, and `raw`, for markup that is not escaped.
- `text`, for a title or a description, which can be in several languages: that of the page.
- `time`, with `formatDay` or `formatDate`, for a date.
- `list`, for the members of a collection, or series, `content`, for the rendered Markdown of the page, and `renderMarkdown`, for any other.
- `site` and `page`, for anything else.

A template is code, which runs when the site is built. In TypeScript, its type is `ITypeTemplate`.


### Objects

Templates get objects, whose classes are those of [`@rdf-link/object`](https://github.com/rdf-link/object): `Page`, `Author`, `Link` and so on. Their properties are the RDF of the site, so what a page refers to is an object too: `[...page.authors].map(({ name }) => name)`. RDF has no order for several values, so sort those that need one. `site` also has:

| | |
| --- | --- |
| `site.page('/one')` | The page at an address |
| `site.articles` | The articles, newest first |
| `site.collection('event')` | A collection, or series, by name |
| `site.members(collection)` | Its members, as objects, in the order that lists show them |
| `site.author('ada')`, `site.pagesBy(author)` | An author, by name, and what they wrote or contributed to |
| `site.item(page)` | A thing as an object of its own type, with the properties that it declares |
| `site.placeOf(collection)` | The address that shows a collection, a series or an author |
| `site.local(address)`, `site.absolute(url)` | An address on the site from a full one, and the other way around |

The things of your own types are objects as well: `type/event.yml` gives a class that extends `Page` with a property for each that it declares, one value with a `maxCount` of `1`, or else a `Set`. Dates are JavaScript's, with their `text` as written, a `File` or a `Page` is an object, and the others are text, numbers, `true` or `false`.

To give them more, add a file with the name of the type to the `object` folder, which is optional, such as `object/event.ts`. It gets that class and returns one that extends it:

```ts
export default (Event) => class extends Event {
  get isOver() {
    return (this.endDate ?? this.startDate) < new Date()
  }
}
```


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

A page with `type: Recipe` can then have a `recipeYield` in its front matter, with all that any page can have, which a type can't declare again. an override of `pageDefaults` can have `targetClass: Recipe`, and a collection `memberType: Recipe`.

The page shows its Markdown, then these properties. A template, such as `template/recipe.ts`, replaces both. With `list`, it can show collections, or series, each with a limit, which is optional:

```ts
export default ({ recipeYield }, { content, html, list }) => html`<p>Servings: ${recipeYield}</p>
  ${content}
  <h2 id="events">Events</h2>
  ${list('event', 3)}`
```

Its class has to be its own: no other type, of the site or of every site, can have the same.


### Templates of pages

Any page can name a template, whatever its type, with `template`: `template: home` is `template/home.ts`. It works in the same way, and comes before one for the type of the page. In [`pageDefaults`](#page-defaults), it can be for all the pages of a type, such as `Article`, or for one without a file, such as `/authors`. The feed and `robots.txt` have none.

These are there for any page, and one of your own with the same name replaces it, such as `template/home.ts`. Each starts with the description of the page and its Markdown:

| Name | Content | Default page |
| --- | --- | --- |
| `home` | The first articles, series and documentation | `/` |
| `not-found` | Links to the related pages | `/404` |
| `bookmarks` | The pages that a reader has bookmarked | `/bookmarks` |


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

The package is the last of a stack, in which each has a single concern:

1. [`ontology`](https://github.com/rdf-link/ontology) defines the terms.
1. [`shapes`](https://github.com/rdf-link/shapes) says what the RDF of each class can be, and [`vocabulary`](https://github.com/rdf-link/vocabulary) has the terms as constants.
1. [`object`](https://github.com/rdf-link/object) has classes for things described with them, which read and write RDF.
1. `site`, this package, turns a folder into those objects, and the objects into a website.

A site is built in steps, in `src/build/load.ts`, and each only has what the one before gave:

1. Read the files.
1. Check what is written, with the file and property of each problem.
1. Resolve it: the defaults, the default pages, and what is left out.
1. Describe it as RDF, with the objects.
1. Validate the RDF, with [`shacl-engine`](https://github.com/rdf-ext/shacl-engine).
1. Render the objects, with the templates.

Its folders are:

- `src`: source of the package.
- `test`: tests of the package.
- `dist`: compiled package (not committed).

In `src`:

- `build`: writes the website, and serves it locally.
- `template`: renders the website's files.
  - `layout`: HTML document around every page.
  - `page`: content of each type of page.
  - `default`: the pages and icons that every site has.
  - `element`: smaller parts of layouts and pages. `list.ts` shows the members of collections, and `entry.ts` those of a site's own types.
- `object`: the site as an object, for templates.
- `rdf`: writes what a site says as RDF, with the classes of its own types, checks it against the shapes, and writes it as Turtle.
- `content`: reads the website's `content`, checks it, and adds the defaults. Its `default` folder has the properties of the pages, links and collections that every site has.
- `config`: the default configuration of every site, in a `config.yml` like that of a site, the filters that search can have, and the formats of files.
- `shape`: how the files of a site are written: the properties of each type that every site has, with their terms in RDF. The shapes of the RDF itself are in `@rdf-link/shapes`.
- `utils`: shared functions for dates, lists, Markdown, markup and URLs.
- `component`: web components, which run in the browser.
- `style`: stylesheets, combined into one.
- `type`: shared TypeScript types.

`build`, `template`, `object`, `rdf`, `content`, `config`, `shape` and `utils` are modules: each has a `mod.ts` with its exports, and only depends on those after it. `type` is too, and any of them can use it. Its types of what a site's files have, such as `IFrontMatter`, are worked out from the shapes in `shape`.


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
