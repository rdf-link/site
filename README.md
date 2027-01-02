# Site

[![npm version](https://img.shields.io/npm/v/@rdf-link/site)](https://www.npmjs.com/package/@rdf-link/site)
[![CI](https://github.com/rdf-link/site/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rdf-link/site/actions/workflows/ci.yml?query=branch%3Amain)
[![MIT license](https://img.shields.io/npm/l/@rdf-link/site)](https://github.com/rdf-link/site/blob/main/LICENSE)

Builds a website from a folder of Markdown pages and data, described with the RDF Link [ontologies](ontology).

## Use

```bash
# Build the website in config, to public
site build

# Serve it at http://localhost:8080, and build it again and reload open pages on changes
site serve

# With other folders
site build path/to/config path/to/public
```

Pages that [aren't published](#publication) are left out. To include those that only their dates leave out, add `--mode dev`.


## Configuration

A site is a folder whose `site.yml` is its only entry point. It says what the site is based on, has its settings, and links to everything else:

```yaml
base: "@rdf-link/site"

title: Notes
url: https://notes.rdf.link

type:
  Article: { source: page }
  Author: { source: data/author.yml }
  Event: { model: model/event.yml, source: data/event.yml }
```

By convention, its files are in these folders, all optional:

| Folder | Content |
| --- | --- |
| `page` | Pages, in Markdown |
| `data` | Things of each type, in YAML |
| `model` | What the site's own types are |
| `object` | What the site adds to the objects of a type |
| `template` | Templates |
| `query` | SPARQL queries of [collections](#collections-from-a-query) |
| `asset` | Sources of files, such as images |


### Base

`base` is `"@rdf-link/site"`, the site in this package's `src/default`, which has the same layout and is read in the same way. It can also be the path of the folder of another site, which has a base itself.

A site has everything that its base has: settings, types, pages, data, templates and files. What it says itself comes first, and what it leaves empty is removed.


### Types

`type` has each type of thing on the site, by name, with:

- `model`: the file that says [what it is](#your-own-types). Only a type that the base doesn't have needs one.
- `source`: where the site has things of the type: a file of `data`, a folder of Markdown pages, or a list of either.
- `template`: what shows one, by the name of a [template](#templates). By default, that of the type that it is a subclass of.
- `list`: the template of a [page that shows them all](#collection-pages), optional.
- `stylesheet`, `script`: the addresses of [those that only what shows it needs](#styles-and-components), optional.
- `object`: a file that [adds to its objects](#objects), optional.

The build stops when a file that `site.yml` links to is missing, and when it doesn't link to a file of the `data`, `model`, `object` or `page` folder.


### Settings

`base` and `url` are the only ones needed. The others are optional, or have defaults in `src/default/site.yml`:

| Property | Default |
| --- | --- |
| `title`, `description` | Placeholders, to replace |
| `themeColor` | `rgb(28, 63, 73)`, the background of the package's own stylesheet |
| `favicon` | `/icon/favicon.svg`, the package's own icon, in white on a circle of the `themeColor` |
| `stylesheet` | `/css/styles.css`, the package's own |
| `script` | The package's own scripts, which every page loads |
| `searchFilter` | `type`, `author`, `series` and `tag` |
| `feed`, `notFoundPage`, `robots` | `/feed.xml`, `/404` and `/robots.txt`: which pages have these uses |
| `shapesGraph` | `/shapes.ttl`, the file with the shapes of the site's own types |
| `namespaceUri` | The `url` and a `/`, which what identifies each thing follows |
| `namespacePrefix` | The first part of the host of the `url`, such as `notes` for `https://notes.rdf.link`, without `www` |

A property of your own replaces the default. A property left empty has no value: `description:` for no description. `title` can't be removed.

To add stylesheets, or scripts, list the package's too:

```yaml
stylesheet:
  - /css/styles.css
  - /css/own.css
```

The search window can filter pages by `author`, `dateIssued`, `dateModified`, `priorVersion`, `series`, `status`, `tag`, `type` and `versionNumber`. List those to show in `searchFilter`, in order, or leave it empty for none. To call one something else, give it a label in `data/search-filter.yml`:

```yaml
type:
  label: Kind
```


### Identifiers

Each thing of a site has an identifier: `lorem` for the page at `/lorem`, or its name for an author, a collection or a series. In RDF, each has a URI, which is the first of these that it has:

1. Its `id`, in full: a URL, such as `id: https://orcid.org/0000-0002-1825-0097` for an author, or a URN.
1. Its `url`, for what can be found at one: a page, a file or an endpoint.
1. Its `urn`.
1. A URN made from that of the site, its type and its identifier, such as `urn:link:notes:author:ada`.

The `urn` of the site, in `site.yml`, is the base of the others. By default, it is `urn:link:` and the `namespacePrefix`, such as `urn:link:notes`. Something with an `id` or a `url` can have a `urn` too, which the RDF then says.

The URI of a page is the `namespaceUri` of the site followed by its identifier, and `namespacePrefix` stands for the first part, so with `notes` for `https://notes.rdf.link/`, `notes:lorem` is `https://notes.rdf.link/lorem`. Pages are published at their URIs, so the namespace can only be the `url` of the site with a `/`.

A property that names a page takes either its identifier or its address: `related: lorem` is `related: /lorem`. One that names a [reference](#references) has `link:` first: `related: link:schema-article`.


### Page defaults

`pageDefaults` has what pages have when they don't set it: any property of a page, but its `title`, `type`, `url` and `versionOf`. `override` replaces them for some pages:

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

Each override says which pages it is for, with one or more of these, which are the terms of [SHACL](https://www.w3.org/TR/shacl/#targets) for what a shape applies to:

- `targetClass`: types of page, by name, your own included. `CollectionPage` includes the feed, as it is one too.
- `targetNode`: single pages, by address, even those that have no file.
- `targetSubjectsOf`: pages that have a property themselves, by its name, such as `versionOf` for [earlier versions](#versions).

A page has the first value there is, of:

1. What it sets itself, in its front matter.
1. An override for its address.
1. For a [default page](#default-pages), what `data/page.yml` or this package sets, such as its description.
1. An override for a property that it has.
1. An override for its type.
1. `pageDefaults` itself.

A property left empty counts as set, so it turns off what comes after. The order of overrides doesn't matter: the build stops if two for the same target set the same property.

Defaults are only configuration, so the RDF of the site doesn't have them: each page has the properties that it ends up with.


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


## Files

Every file that a site publishes, besides its pages, is declared in `data/asset.yml`, by its address, with the source that it is made from:

```yaml
/img/photo.jpg:
  source: asset/img/photo.jpg
/css/own.css:
  source:
    - asset/css/colors.css
    - asset/css/layout.css
```

- One source with the same extension is copied.
- Several are combined and minified, in order, for CSS or JavaScript.
- TypeScript is bundled as JavaScript, for an address that ends in `.js`.
- A template, such as `template/favicon.ts`, writes the file.
- The name of an npm package bundles that package, which the site's scripts then share.

A file has one format, which its extension says. `src/default/data/format.yml` has the formats, each with its media type and extensions. Those with a `source`, a template, are the [formats that any page can have](#formats-of-pages). A file with any other extension is published too, without a format.

The build stops when a file in the `asset` folder is in no source, when a source isn't there, and when a property, such as `image`, `script` or `icon`, names a file that isn't declared. It doesn't check files on other sites, or those that Markdown shows.

An icon is a whole SVG file, such as `/icon/own.svg`, but needs `id="root"` on its `svg` element, for pages to show it.

This package declares files of its own in the same way, in `src/default/data/asset.yml`: the stylesheet, the scripts, the icons and the shapes. An entry of yours with the same address replaces one, and one left empty removes it:

```yaml
/js/page-list.js:
```

Templates get all of them as `site.assets`, each with its `url` and `format`.


## Without JavaScript

Every page is whole as HTML, and its scripts only add to it. Its `body` has the class `nojs`, which a script removes before anything shows, so a stylesheet can have rules for readers without JavaScript:

```css
.nojs .needs-script {
  display: none;
}
```


## Web app

The same pages are a progressive web app, in browsers that support it, over HTTPS or on `localhost`:

- `/manifest.json` lets readers install the site as an app, with its `title`, `description`, `themeColor`, `favicon` and `touchIcon`. Some browsers only offer to with a large icon, so the `favicon` is best an SVG.
- `/service-worker.js` keeps a copy of each page and file that a reader opens, and shows it when there is no connection. With a connection, everything is from the network, so nothing is out of date. Pages never opened before show `/offline`, and search only finds what it has loaded before.

Both are [files](#files) that a site can replace, or do without, in `data/asset.yml`:

```yaml
/manifest.json:
/service-worker.js:
```


## Formats of pages

A page is available as HTML, and as Markdown and Turtle too when its `format` says so, by extension. [`pageDefaults`](#page-defaults) can say it for every page, or for some:

```yaml
pageDefaults:
  format: [html, md, ttl]
```

`/articles` is then published as `articles.html` and `articles.ttl`, and the HTML links to the other. A server that can negotiate chooses between them for `/articles`, by the `Accept` header of the request, as `site serve` does. One that only serves files, such as GitHub Pages, has HTML there, and Turtle at `/articles.ttl`.

The colophon of an article lists its formats, with links to their files.

The Markdown is the page's file, at the page's address: `page/one.md` is at `/one.md`. Its front matter is as written, comments included, followed by the properties that the page has from elsewhere: its `type` and `url`, its `pageDefaults`, its `series`, by the names in `data/page-series.yml`, and the versions before it, as its `priorVersion`. The Turtle links to it with `page:content`.

The Turtle describes the page in the terms of the ontologies, with what it names that has no address of its own, such as its authors and its tags, and the collection that it shows, with its members. That of the homepage describes the site, with its files, its [references](#references) and all else without an address. The order of a collection, or of the pages of a series, is only with the page that shows it, or else the homepage. It has every property of a page, even those that the HTML doesn't show, such as its `status`, but not its text.

`/shapes.ttl` has the [SHACL](https://www.w3.org/TR/shacl/) shapes of its own types, which import [those](shapes) for files, pages, resources and sites. Each Turtle file links to it with `sh:shapesGraph`. The build checks the site against them all, whatever its formats. Pages refer to things that other pages describe, such as their authors, so a validator needs the Turtle of the whole site together. No page with Turtle can have the address `/shapes`, and the setting `shapesGraph` says where else the file is.

The default 404 page and `/bookmarks` are only HTML, and the feed, `robots.txt` and the sitemap have a single format, which their address says. The Turtle of the homepage describes them, as it does any page without Turtle of its own.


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
| `/offline` | What the [web app](#web-app) shows for a page that it can't, without a connection |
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
- `id`: the URN that identifies it, optional. By default, it is made from the [`urn` of the site](#identifiers) and its name, such as `urn:link:notes:reference:schema-article`.

A reference is not what it is to, so it has a URN rather than that address: its title and its date are its own. In RDF, it is an `InternalReference` or an `ExternalReference`, by where its target is.

The `related`, `citation`, `breadcrumb`, `changelog`, `isReplacedBy`, `authorLink` and navigation properties name pages, by identifier or address, references, by `link:` and their name, or [collections](#collections), by name:

```yaml
related:
  - styles
  - link:schema-article
```

A link has the title, and in the navigation the icon, of what is named: that of the reference, or of the page or collection itself. One to a collection leads to the page that shows it. A page comes before a collection with the same name. `breadcrumb` is the way to a page, in order, which can be any: pages have no hierarchy. It starts with the reference `home`.

Every site has these references, which an entry can change, or remove when left empty: `home`, `articles`, `authors`, `series`, `bookmarks`, `feed`, `top` and `mit-license`.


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


## Versions

A page has the version that it is at as its `versionNumber`. An earlier one is a Markdown file of its own, which says what it is a `versionOf`. To make a new version of `page/one.md`:

1. Copy the file as it is, under any other name, such as `page/one-1.0.md`.
1. In the copy, replace `url`, if it has one, with `versionOf`:

   ```yaml
   versionOf: one
   versionNumber: "1.0"
   ```

1. In `page/one.md`, raise the `versionNumber`, say what changes in [`versionNotes`](#changelog), then make the changes.

The current version stays at `/one`, and the earlier one is at `/one/1.0`, unless it has a `url`. It starts with a link to the current version, and both end with a list of all versions, in the order of their numbers, so `1.10` comes before `1.9`.

An earlier version isn't in collections, or on the authors page. It isn't in the feed, in search or in the sitemap either, unless it says so, such as with `inSearch: true`, as those are only [page defaults](#page-defaults). Search engines are told that the current version is the one to show. When a page is left out of the site, its versions are too.

The build stops when a version has no `versionNumber`, or has that of the current one, and when it is a version of another version, or of a page without a `versionNumber`.

`priorVersion` names earlier versions that are elsewhere, the latest first. They come after those with `versionOf`. It can also name pages of the site, which are then versions of the page too, in that order rather than that of their numbers:

```yaml
versionNumber: "1.1"
priorVersion:
  - versionNumber: "0.9"
    url: https://example.org/one-0.9
gitSourceControlUri: https://github.com/example/one
```

`gitSourceControlUri` is the address of the Git repository with its source. A site has versions too, so its `site.yml` can have one.

In RDF, the page is what all its versions are versions of, so its address stays the same. The current version only has an identifier, its page's address and its number, such as `/one/1.1`, where nothing is published until it is an earlier version. `resource:version` has every version, `resource:versionOf` is its inverse, `resource:priorVersion` goes from a version to those before it, and `resource:versionHistory` lists them from the current one, for a page with a `versionNumber`.


### Changelog

`versionNotes` says what changed since the version before, in Markdown, or in one text for each language:

```yaml
versionNumber: "1.1"
versionNotes: |
  - Explains *versions*.
  - Has a shorter introduction.
```

A page with earlier versions on the site has a changelog, at its address and `/changelog`, such as `/one/changelog`. It has each version, from the current one, with its date, its `versionNotes`, and the differences between its text and that of the version before. These are of the Markdown after the front matter, by line, then by word in lines that are alike. A version that is elsewhere has no differences, as the site doesn't have its text.

The page and its versions link to the changelog. The feed, search and the sitemap don't have it, unless an override of `pageDefaults` for its address says so.

- To have another page as the changelog, name it, or a reference, in the page and in each of its versions: `changelog: one-changes`.
- To have none, leave it empty in the page: `changelog:`.
- To write an introduction, add a page of your own at that address, with `template: changelog`.

In RDF, the notes are the [`adms:versionNotes`](https://www.w3.org/TR/vocab-adms/) of the version, and the page has the changelog as its `resource:changelog`.


## Collections

A collection is a set of things of one class, such as the articles, authors or events of a site. It isn't a page, but pages can show it.

Every site has these:

| Name | Members | Default page |
| --- | --- | --- |
| `article` | Pages of type `Article`, newest first | `/articles` |
| `author` | `data/author.yml` | `/authors` |
| `documentation` | Pages of type `Documentation`, newest first | |
| `page-series` | `data/page-series.yml` | `/series` |
| `reference` | References to other sites, of `data/reference.yml` | |

A series is a collection too, of pages picked by hand and in order. Series and collections can't have the same name.


### Authors

Each is an entry of `data/author.yml`, by name:

```yaml
ada:
  authorName: Ada Lovelace
  authorPicture: /img/ada.jpg
  authorBio: Wrote the first *program*.
  authorLink: link:ada-orcid
```

Only `authorName` is needed. `authorLink` is one or more [references](#references), or pages of the site.

What an author is the author of, `authorOf`, is worked out from the pages, so it isn't written: those that name them in `author`, which can have several, and those with a `contribution` of theirs, such as `contribution: { author: ada, description: Review }`.


### Your own collections

Add them to `data/collection.yml`, which is optional, each by its name:

```yaml
event:
  title: Events
  memberType: Event
```

- `title`: what it is called.
- `memberType`: the type of its members, by its name in `site.yml`, such as `Article`, or one of [your own](#your-own-types). They are the things of exactly that type.
- `orderBy`: the property that its members are in the order of, by its name in their type, optional, or several. Each can have `asc`, for ascending, which it is without either, or `desc`, for descending: `orderBy: [startDate desc, title]` has the newest first, then is by title for those with the same date. Those without a value are last. By default, they are in the order of their file. In RDF, each is a `resource:Ordering`.
- `description`: optional.

With `Event: { model: model/event.yml, source: data/event.yml }` in `site.yml`, its members are those of `data/event.yml`, in order:

```yaml
launch:
  title: Launch
  description: Where it all begins.
  url: https://example.org/launch
  startDate: 2027-03-04T18:00:00Z
  location: London
```

Each has the properties of its type, and needs those that have a `minCount`.

An entry for one of the default collections changes its title or description, and one left empty removes it.


### Collections from a query

The members of a collection can be the results of a SPARQL query instead, which the browser of each reader runs, so that they are always up to date. In `site.yml`, link to the endpoints, and to your collections:

```yaml
type:
  Collection: { source: data/collection.yml }
  Endpoint: { source: data/endpoint.yml }
```

Each endpoint is an entry of `data/endpoint.yml`, by name, which any number of collections can use:

```yaml
volunteering:
  title: Volunteering data
  url: https://sparql.volunteeringdata.io/sparql
```

- `url`: the full address of the SPARQL endpoint, which has to allow requests from other sites (CORS).
- `title` and `description`: optional.

Each collection is one of `data/collection.yml`, with an `endpoint` and a `query`:

```yaml
opportunity:
  title: Volunteer in Midlothian
  memberType: Opportunity
  endpoint: volunteering
  query: query/opportunity.rq
  parameter:
    localAuthority: Midlothian
```

- `memberType`: the type of the results. It needs a [model](#your-own-types), but no `source`. They show with its `template`, or else like any other entry, in the order of the `orderBy` of the collection, or as they come.
- `endpoint`: the name of the endpoint.
- `query`: a file of the `query` folder.
- `parameter`: the values of the parameters of the query, by name, optional.

The query is a `CONSTRUCT`, whose results have the class and the properties of the model. A parameter is a variable that starts with a `$`:

```sparql
PREFIX : <https://ns.volunteeringdata.io/>
PREFIX resource: <https://ns.rdf.link/resource/>

CONSTRUCT { ?activity a :Activity ; resource:title ?title }
WHERE {
  ?activity a :Activity ; :title ?title .
  FILTER(CONTAINS(LCASE(?title), LCASE($keyword)))
}
```

`title` and `description` are `resource:title` and `resource:description`, and a property of your own has the `path` that its model gives it.

The collection shows as any other does, on a [collection page](#collection-pages), with its `pageSize`, or with `{{ list opportunity limit=3 }}`. That can give parameters other values, without spaces: `{{ list opportunity limit=3 localAuthority=Falkirk }}`.

A parameter left empty is for the reader to give. A form asks for it, by its name in words, such as Local authority, and the address of the page then has it, such as `/search?localAuthority=Falkirk`:

```yaml
  parameter:
    localAuthority:
```

What a reader gives is text, so a query that needs a number converts it: `xsd:double($latitude)`. Parameters are put in the query as RDF values, so they can't change the rest of it.

- The template, and the [`object`](#objects) of the type, run in the browser. They can't import anything that needs Node.js, and their `site` and `page` only have the results, not the rest of the site.
- Results aren't checked against the model, so a template has to do without what may be missing. HTML in their Markdown shows as text.
- The `list` template of the type isn't used.
- The results aren't in the search, the RDF or the structured data of the site, and need JavaScript.
- The RDF of the site has the query itself, with the collection, in the terms of the [page ontology](ontology/page.trig): its `page:endpoint`, a `resource:Endpoint` with a `resource:url`, the text of its `page:query`, and its `page:parameter` as `rdf:JSON`. So don't put secrets in any of them.

The `<query-list>` component does this, in `/js/query-list.js`. Only a site with such a collection has it, and only pages that show one load it.


### Your own types

Each has a model, which `site.yml` links to:

```yaml
class: https://schema.org/Event
subClassOf: [Describable, Identifiable]
property:
  title:
    minCount: 1
  url:
    datatype: Url
    maxCount: 1
  startDate:
    datatype: Date
    minCount: 1
    maxCount: 1
  location:
    datatype: Text
    maxCount: 1
```

- `class`: the full address of the class.
- `subClassOf`: one or more types that it is a subclass of, by name, optional. It can have all that they can: `Describable` has `title` and `description`, `Taggable` has [`tag`](#tags), and [`Page`](#your-own-types-of-page) has all that a page does. The shapes of the site say so of its class.
- `property`: its properties, by name, in the order they show, optional. Each has:
  - `path`: its full address, optional. By default, it is its name after what the address of the class starts with, such as `https://schema.org/startDate`.
  - `datatype`: `Boolean`, `Date`, `Integer`, `Json`, `LangString`, `Language`, `Markdown`, `Number`, `PositiveInteger`, `Text` or `Url`. A `LangString` can be in several languages, a `Language` is the tag of one, and `Json` is values by name, as they are.
  - `class`: instead of a `datatype`, the type of the things that its values name, such as `Page`, `File` or `Author`.
  - `minCount`: the fewest values it can have, optional. By default, none: with `1`, every entry needs it.
  - `maxCount`: the most values it can have, optional. By default, any number, as a list, or alone if there is one. With `1`, it is never a list.
  - `label`: what it is called, such as `start date`, which shows with a capital letter, optional. By default, it is the property's name in words.

A property from another type, such as `title` above, already has a `path`, and a `datatype` or a `class`. The model can only say more of it.

The types of every site are declared in the same way, in `src/default/model`. A few keys are mostly for them: `extension`, that of the addresses of pages with a single file, `namedBy`, another property that names things, and, for a property, `derived` for one that is worked out rather than written, and `internal` for what no Turtle has.

These keys are the terms of [SHACL](https://www.w3.org/TR/shacl/), as a type says what its entries must have, like a shape does. All have the name of their term, except:

| Key | Term |
| --- | --- |
| `class`, of a type | `sh:targetClass` |
| `subClassOf` | `rdfs:subClassOf` |
| `label` | `sh:name` |

A type can't have the name, or the class, of another.

The build stops on entries that don't have the properties of their type. The page of the collection has its members in its structured data, with these addresses.

Lists show an entry's title and description, then its other properties. To show it another way, name a template in `site.yml`, such as `template: event` for `template/event.ts`. It gets the entry, and what it needs to write HTML, and returns what goes in the list item:

```ts
export default ({ title, startDate, location }, { html, join, text, time, formatDay }) =>
  html`<strong>${text(title)}</strong> ${join([time(startDate, formatDay), location], ', ')}`
```

The second argument has:

- `html`, which escapes the values in it, and `optional`, the same, but nothing when a value is missing.
- `join`, for the values there are, with a separator, and `raw`, for markup that is not escaped.
- `text`, for a title or a description, which can be in several languages: that of the page.
- `link`, for a link to a page, a reference, an author, a collection, a series, or something of your own data, with its title or name. Its options are `text`, to show instead, `asIcon`, to show its icon when it has one, and `attributes`, for others of the element.
- `time`, with `formatDay` or `formatDate`, for a date.
- `list`, for the members of a collection, or series, `content`, for the rendered Markdown of the page, and `renderMarkdown`, for any other.
- `types`, for the [members of a collection](#objects) as objects of their own types.
- `site` and `page`, for anything else.

A template is code, which runs when the site is built. In TypeScript, its type is `ITemplate`.


### Styles and components

A type can have stylesheets and scripts of its own, such as that of a web component which its template shows things with. Declare them in [`data/asset.yml`](#files), then name them in `site.yml`:

```yaml
type:
  Event:
    model: model/event.yml
    source: data/event.yml
    template: event
    stylesheet: /css/event.css
    script: /js/event-card.js
```

Here, `template/event.ts` can give an `<event-card>`, which `/js/event-card.js` defines:

```ts
export default ({ title, location }, { html, text }) =>
  html`<event-card heading="${text(title)}" location="${location}"></event-card>`
```

- Each is one address, or a list of them. By default, they are those of the type that it is a subclass of.
- Only the pages that show things of the type load them: those of its type, and those with a list of some, such as the results of a [query](#collections-from-a-query).
- For a single page, name its scripts in its front matter instead: `script: /js/map.js`. In its Markdown, put the opening tag of a component, such as `<my-map>`, alone on its line, or it is in a paragraph.
- A list of the results of a query is a `<query-list>` with the name of the type, so its styles can be for `query-list[type='Event'] ul`.


### Objects

Templates get objects, whose classes are in [`src/object`](src/object): `Page`, `Author`, `Referenceable` and so on. TypeScript can import them from `@rdf-link/site/object`. Their properties are the RDF of the site, so what a page refers to is an object too: `[...page.authors].map(({ name }) => name)`. RDF has no order for several values, so sort those that need one. `site` and `types` also have:

| | |
| --- | --- |
| `site.page('/one')` | The page at an address |
| `site.author('ada')`, `site.collection('event')` | An author, and a collection or a series, by identifier |
| `site.iri('one')` | The URI of what has an identifier |
| `site.local(address)`, `site.absolute(url)` | An address on the site from a full one, and the other way around |
| `types.members(collection)` | The members of a collection, as objects, in the order that lists show them |
| `types.object(page)` | A thing as an object of its own type, with the properties that it declares |
| `types.nameOf(page)` | The name of the type of a page |

The things of your own types are objects as well: `model/event.yml` gives a class that extends `Page` with a property for each that it declares: one value with a `maxCount` of `1`, or else a `Set`. Dates are JavaScript's, with their `text` as written, things, such as files and pages, are objects, and the others are text, numbers, `true` or `false`.

To give them more, link to a file as the `object` of the type, such as `object: object/event.ts`. It gets that class and returns one that extends it:

```ts
export default (Event) => class extends Event {
  get isOver() {
    return (this.endDate ?? this.startDate) < new Date()
  }
}
```


### Your own types of page

A page is an `Article` unless its front matter has another `type`: `CollectionPage`, `Documentation`, `Page`, or one of your own, which is a `Page` with what you declare. With `Recipe: { model: model/recipe.yml }` in `site.yml`:

```yaml
class: https://schema.org/Recipe
subClassOf: Page
property:
  recipeYield:
    datatype: Text
    label: servings
    maxCount: 1
```

A page with `type: Recipe` can then have a `recipeYield` in its front matter, with all that any page can have. An override of `pageDefaults` can have `targetClass: Recipe`, and a collection `memberType: Recipe`.

The page shows its Markdown, then these properties. A template, such as `template: recipe` for `template/recipe.ts`, replaces both. With `list`, it can show collections, or series, each with a limit, which is optional:

```ts
export default ({ recipeYield }, { content, html, list }) => html`<p>Servings: ${recipeYield}</p>
  ${content}
  <h2 id="events">Events</h2>
  ${list('event', 3)}`
```

Its class has to be its own: no other type, of the site or of every site, can have the same.


### Templates

Every page has a template, which `template` names, whatever the type of the page: `template: poster` is `template/poster.ts`. It comes before the one that `site.yml` has for its type. In [`pageDefaults`](#page-defaults), it can be for all the pages of a type, or for a default page, such as `/authors`.

These are there for any site, and one of your own with the same name replaces it:

| Name | Content |
| --- | --- |
| `page` | The Markdown of the page, with the properties of a type of your own |
| `article` | The colophon, with the author, dates and tags, then the Markdown |
| `collection` | The Markdown, then the members of the collection |
| `articles`, `authors`, `series` | The members of a [collection page](#collection-pages) |
| `list`, `bookmarks` | A list, for a [part of a page](#templates-in-a-page) |
| `html`, `md`, `ttl` | A page in each format. `html` has the template of the page in it |
| `feed`, `robots`, `sitemap` | The pages with that content |
| `favicon`, `shapes` | The [files](#files) with that content |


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

The members are in a list, unless their type has a `list` in `site.yml`: the template to show them with, which gets the page. Those of articles, authors and series do, and one of yours can, such as a calendar for events.


### Templates in a page

A line of Markdown can include a template, with options. `list` shows a collection, or series:

```markdown
{{ list event limit=3 }}
```

With `limit`, which is optional, it shows the first members, then a link to the collection's page, if there are more and it has one.

A template of your own works too: `{{ poster size=large }}` includes `template/poster.ts`, which gets the page, the view, and `{ size: 'large' }`. A name after that of the template is its `of`, such as `event` above.


### Links in a page

A link in Markdown can name a page of the site, or a [reference](#references), instead of giving its address:

```markdown
See [the class][link:schema-article], [link:schema-article][] and [styles][].
```

- `[text][name]` has the text given, and `[name][]`, or `[][name]`, the title of what it leads to.
- A definition in the page itself, such as `[name]: https://example.org/`, comes first.
- `[name]` alone stays text.
- The build stops when nothing has the name. The text of a link to a page that is left out shows without a link.

The published Markdown ends with the address of each name, so that other tools can follow these links.


## Architecture

The package defines the terms that describe sites, says what the RDF of each class can be, turns a folder into a knowledge graph, and writes the objects that read it as a website. The terms of other vocabularies, such as RDF and SHACL, come from [`vocabulary`](https://github.com/rdf-link/vocabulary), as constants.

In the ontologies, a class whose name ends in `-able`, such as `resource:Versionable`, says what something *can* have, and its subclasses can have it too: a page is `Translatable` even without a translation. What something *must* have here, such as a page its title, is for the shapes, which are stricter, as they are those of this package rather than of everything that uses the terms.

A site is built in steps:

1. **Read** the site and its base, down to the one that every site has, as entries: the site, and each of its pages, files, authors and so on, with the defaults.
1. **Turn** them into one knowledge graph, as [JSON-LD](https://www.w3.org/TR/json-ld11/), whose context gives every key its term.
1. **Validate** the graph against the shapes, with [`shacl-engine`](https://github.com/rdf-ext/shacl-engine).
1. **Write** each page of the site with its template, in each of its formats, and each file from its source.

Templates only have the site, an object that reads the graph, and the text of the Markdown, which RDF has no place for.

Its folders are:

- `ontology`: the ontologies of files, pages, resources and sites, which define the terms.
- `shapes`: the SHACL shapes that say what the RDF of each class can be, with examples, and the tests that check them.
- `src`: source of the package.
- `test`: tests of the package.
- `dist`: compiled package (not committed).

In `src`, `cli.ts` is the command, `mod.ts` has what a site's own files, or another program, can import, and the folders are:

- `default`: the base of every site, laid out as any other: `site.yml`, `model`, `data`, `page`, `template` and `asset`.
  - `template/layout`: the HTML document around every page.
  - `template/element`: smaller parts of pages.
- `read`: reads each folder from its `site.yml`, puts a site on its base, adds the defaults, and works out what follows from them, such as the members of a collection.
- `model`: the types, from their models: what can be written, what it is in RDF, and the objects that templates get.
- `object`: the classes of the objects that read and write the RDF of files, pages, resources and sites.
- `rdf`: the graph, with its context and the shapes of the site's own types, both made from the models, and the checks.
- `site`: what there is to publish: the site, and the addresses of its things.
- `view`: what templates are given to write with.
- `build`: runs the steps, writes the files to a folder, and serves them locally.
- `vocabulary`: the terms of the ontologies, as constants.
- `utils`: shared functions for dates, lists, Markdown, markup and addresses.

To add a property, define it in `ontology`, add it to `src/vocabulary` and to a model, in `src/default/model`, then show it in a template. Its values are checked by its `datatype`, and by the shapes, in `shapes`. Add it to its class in `src/object` too, for templates to read it. To add a format of pages, add a template, then name it as the `source` of the format in `src/default/data/format.yml`.


## Container

```bash
# Build (rebuild if Containerfile or package.json changes)
docker build --file Containerfile --tag site .

# Test
docker run --rm --volume "$PWD":/dist site test

# Serve the website of a sibling folder, such as notes
# http://localhost:8080
# Watch changes to its config or to src
docker run --rm --interactive --tty --publish 8080:8080 --volume "$PWD":/dist --volume "$PWD/../notes":/notes site start -- /notes/config /notes/public
```


## License

This package is released under the [MIT License](LICENSE), but for the ontologies and shapes, in `ontology` and `shapes`, which are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Copyright © 2026 Matthieu Bosquet.
