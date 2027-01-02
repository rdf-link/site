---
title: Configuration
description: What is in the folder of a site, its settings, and the defaults of its pages.
dateIssued: 2027-01-02
---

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
| `query` | SPARQL queries of [collections](/collections#collections-from-a-query) |
| `asset` | Sources of files, such as images |

## Base

`base` is `"@rdf-link/site"`, the site in this package's `src/default`, which has the same layout and is read in the same way. It can also be the path of the folder of another site, which has a base itself.

A site has everything that its base has: settings, types, pages, data, templates and files. What it says itself comes first, and what it leaves empty is removed.


## Types

`type` has each type of thing on the site, by name, with:

- `model`: the file that says [what it is](/types). Only a type that the base doesn't have needs one.
- `source`: where the site has things of the type: a file of `data`, a folder of Markdown pages, or a list of either.
- `template`: what shows one, by the name of a [template](/templates). By default, that of the type that it is a subclass of.
- `list`: the template of a [page that shows them all](/collections#collection-pages), optional.
- `stylesheet`, `script`: the addresses of [those that only what shows it needs](/templates#styles-and-components), optional.
- `object`: a file that [adds to its objects](/types#objects), optional.

The build stops when a file that `site.yml` links to is missing, and when it doesn't link to a file of the `data`, `model`, `object` or `page` folder.


## Settings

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


## Identifiers

Each thing of a site has an identifier: `lorem` for the page at `/lorem`, or its name for an author, a collection or a series. In RDF, each has a URI, which is the first of these that it has:

1. Its `id`, in full: a URL, such as `id: https://orcid.org/0000-0002-1825-0097` for an author, or a URN.
1. Its `url`, for what can be found at one: a page, a file or an endpoint.
1. Its `urn`.
1. A URN made from that of the site, its type and its identifier, such as `urn:link:notes:author:ada`.

The `urn` of the site, in `site.yml`, is the base of the others. By default, it is `urn:link:` and the `namespacePrefix`, such as `urn:link:notes`. Something with an `id` or a `url` can have a `urn` too, which the RDF then says.

The URI of a page is the `namespaceUri` of the site followed by its identifier, and `namespacePrefix` stands for the first part, so with `notes` for `https://notes.rdf.link/`, `notes:lorem` is `https://notes.rdf.link/lorem`. Pages are published at their URIs, so the namespace can only be the `url` of the site with a `/`.

A property that names a page takes either its identifier or its address: `related: lorem` is `related: /lorem`. One that names a [reference](/pages#references) has `link:` first: `related: link:schema-article`.


## Page defaults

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
- `targetSubjectsOf`: pages that have a property themselves, by its name, such as `versionOf` for [earlier versions](/versions).

A page has the first value there is, of:

1. What it sets itself, in its front matter.
1. An override for its address.
1. For a [default page](/pages#default-pages), what `data/page.yml` or this package sets, such as its description.
1. An override for a property that it has.
1. An override for its type.
1. `pageDefaults` itself.

A property left empty counts as set, so it turns off what comes after. The order of overrides doesn't matter: the build stops if two for the same target set the same property.

Defaults are only configuration, so the RDF of the site doesn't have them: each page has the properties that it ends up with.
