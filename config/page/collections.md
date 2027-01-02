---
title: Collections
description: Sets of things, such as articles, authors or events, and the pages that show them.
dateIssued: 2027-01-02
---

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

## Authors

Each is an entry of `data/author.yml`, by name:

```yaml
ada:
  authorName: Ada Lovelace
  authorPicture: /img/ada.jpg
  authorBio: Wrote the first *program*.
  authorLink: link:ada-orcid
```

Only `authorName` is needed. `authorLink` is one or more [references](/pages#references), or pages of the site.

What an author is the author of, `authorOf`, is worked out from the pages, so it isn't written: those that name them in `author`, which can have several, and those with a `contribution` of theirs, such as `contribution: { author: ada, description: Review }`.


## Your own collections

Add them to `data/collection.yml`, which is optional, each by its name:

```yaml
event:
  title: Events
  memberType: Event
```

- `title`: what it is called.
- `memberType`: the type of its members, by its name in `site.yml`, such as `Article`, or one of [your own](/types). They are the things of exactly that type.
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


## Collection pages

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


## Collections from a query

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

- `memberType`: the type of the results. It needs a [model](/types), but no `source`. They show with its `template`, or else like any other entry, in the order of the `orderBy` of the collection, or as they come.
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

- The template, and the [`object`](/types#objects) of the type, run in the browser. They can't import anything that needs Node.js, and their `site` and `page` only have the results, not the rest of the site.
- Results aren't checked against the model, so a template has to do without what may be missing. HTML in their Markdown shows as text.
- The `list` template of the type isn't used.
- The results aren't in the search, the RDF or the structured data of the site, and need JavaScript.
- The RDF of the site has the query itself, with the collection, in the terms of the [page ontology](https://github.com/rdf-link/site/blob/main/ontology/page.trig): its `page:endpoint`, a `resource:Endpoint` with a `resource:url`, the text of its `page:query`, and its `page:parameter` as `rdf:JSON`. So don't put secrets in any of them.

The `<query-list>` component does this, in `/js/query-list.js`. Only a site with such a collection has it, and only pages that show one load it.
