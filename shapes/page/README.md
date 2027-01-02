# Shapes for describing web pages in RDF Link

SHACL shapes that check web pages, their authors and the collections they show.

- [`shapes.trig`](shapes.trig): the shapes `https://shape.rdf.link/page/`, version `https://shape.rdf.link/page/0.1.0`.
- [Ontology](../../ontology/page.trig): the ontology they check, `https://ns.rdf.link/page/`, version `https://ns.rdf.link/page/0.1.0`.
- [`example`](example/) and [`test-manifest.trig`](test-manifest.trig): examples checked against these shapes, and the tests that check them, `https://test.rdf.link/page/0.1.0`.

Validate the pages of a site together. An article refers to its authors and series, which other pages describe, so on its own it can fail.

What pages, collections and references have in common with other resources, such as their titles, dates and versions, is checked by the [resource shapes](../resource/README.md).

`page:Article`, `page:Documentation` and `page:FeedPage` have no property of their own, so they have no shape of their own either: those of pages and collection pages target them.

## Shapes

### `AuthorShape`

Targets `page:Author`, and the subject of any property whose domain is `page:Author`.

| Property | Constraint |
|---|---|
| `authorName` | exactly one `xsd:string` |
| `authorBio` | language-tagged strings, at most one per language tag |
| `authorLink` | any number, each an IRI |
| `authorOf` | any number, each an IRI or blank node |
| `authorPicture` | at most one IRI |


### `CollectionPageShape`

Targets `page:CollectionPage` and `page:FeedPage`, and the subject of any property whose domain is `page:CollectionPage`.

It has one `collection`, unless it is a `page:FeedPage`, which can have any number.

| Property | Constraint |
|---|---|
| `collection` | any number, each an IRI of a `page:Collection` or `page:PageSeries` |
| `pageSize` | at most one `xsd:positiveInteger` |


### `CollectionShape`

Targets `page:Collection` and `page:PageSeries`, and the subject of `page:member`, `page:memberType` or `page:page`.

It has at least one `memberType`, unless it is a series.

| Property | Constraint |
|---|---|
| `resource:title` | at least one |
| `member` | any number, each an IRI or blank node |
| `memberType` | at most one IRI |


### `CollectionQueryShape`

Targets the subject of `page:endpoint`, `page:parameter` or `page:query`: a collection whose members are the results of a query needs both the query and what answers it.

| Property | Constraint |
|---|---|
| `endpoint` | exactly one IRI |
| `parameter` | at most one `rdf:JSON`, an object |
| `query` | exactly one `xsd:string` |


### `PageContributionShape`

Targets `page:PageContribution`.

| Property | Constraint |
|---|---|
| `author` | exactly one IRI of a `page:Author` |
| `resource:description` | at least one |


### `PageSeriesShape`

Targets `page:PageSeries`, and the subject of any property whose domain is `page:PageSeries`.

| Property | Constraint |
|---|---|
| `page` | at most one list, whose members are each an IRI |


### `PageShape`

Targets `page:Article`, `page:CollectionPage`, `page:Documentation`, `page:FeedPage`, `page:Page` and `page:RobotsPage`, and the subject of any property whose domain is `page:Page`.

| Property | Constraint |
|---|---|
| `author` | any number, each an IRI of a `page:Author` |
| `headingStyle` | at most one `page:Numbered` |
| `inFeed` | at most one `xsd:boolean` |
| `inSearch` | at most one `xsd:boolean` |
| `inSitemap` | at most one `xsd:boolean` |
| `outlineMaxLevel` | at most one `xsd:integer` from 1 to 6 |
| `outlineMinLevel` | at most one `xsd:integer` from 1 to 6 |
| `status` | at most one of `page:Archived`, `page:Draft`, `page:Stable` |
| `file:format` | any number, one of `file:Html`, `file:Markdown`, `file:Text`, `file:Turtle`, `file:Xml` |
| `about` | any number, each a full web address, starting with `http://` or `https://` |
| `bookmarked` | at most one `xsd:boolean` |
| `citation` | any number, each an IRI |
| `content` | at most one IRI |
| `contribution` | any number, each an IRI or blank node conforming to `PageContributionShape` |
| `image` | at most one IRI |
| `imageDescription` | language-tagged strings, at most one per language tag |
| `breadcrumb` | at most one list, whose members are each an IRI |
| `related` | any number, each an IRI |
| `script` | any number, each an IRI |
| `series` | any number, each an IRI of a `page:PageSeries` |
| `template` | at most one `xsd:string` |
| `resource:url` | a path on the site, such as `/articles`, or a full address |


### `PageTitleShape`

Targets `page:Article`, `page:CollectionPage`, `page:Documentation`, `page:FeedPage`, `page:Page` and `page:RobotsPage`.

| Property | Constraint |
|---|---|
| `resource:title` | at least one |


### `RobotsPageShape`

Targets `page:RobotsPage`, and the subject of any property whose domain is `page:RobotsPage`.

| Property | Constraint |
|---|---|
| `allowedUserAgent` | any number, each an `xsd:string` |
| `disallowedUserAgent` | any number, each an `xsd:string` |
