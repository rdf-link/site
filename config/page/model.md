---
title: The model
description: "What a site is made of, in pictures: its classes, what each can have, and how they link to each other."
dateIssued: 2027-01-02
script: /js/diagram.js
---

The terms are defined in four [ontologies](https://github.com/rdf-link/site/tree/main/ontology), and this page is a map of them:

| Prefix | Ontology | What it describes |
| --- | --- | --- |
| `resource:` | [`ontology/resource.trig`](https://github.com/rdf-link/site/blob/main/ontology/resource.trig) | What things have in common, such as titles, dates and versions |
| `file:` | [`ontology/file.trig`](https://github.com/rdf-link/site/blob/main/ontology/file.trig) | Files and their formats |
| `page:` | [`ontology/page.trig`](https://github.com/rdf-link/site/blob/main/ontology/page.trig) | Pages, and what goes with them: authors, collections and series |
| `site:` | [`ontology/site.trig`](https://github.com/rdf-link/site/blob/main/ontology/site.trig) | The site itself |

In the diagrams, each ontology has its colour:

```mermaid
flowchart LR
    site["site:"]:::site ~~~ page["page:"]:::page ~~~ file["file:"]:::file ~~~ resource["resource:"]:::resource ~~~ other["Other vocabularies"]:::other

    classDef site fill:#6b3fa0,stroke:#4a2b70,color:#ffffff
    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef file fill:#9a4a00,stroke:#6b3300,color:#ffffff
    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
    classDef other fill:#5a5f66,stroke:#3d4146,color:#ffffff
```

## At a glance

A site has pages, files and references. The label of each arrow is the property that links one to the other.

```mermaid
flowchart TD
    Site:::site -->|site:page| Page:::page
    Site -->|site:asset| File:::file
    Site -->|site:reference| Referenceable:::resource
    Site -->|site:author| Author:::page

    Page -->|page:author| Author
    Page -->|page:series| PageSeries:::page
    Page -->|page:image| File
    Page -->|page:related| Referenceable
    Page -->|resource:tag| Tag:::resource

    CollectionPage:::page -.->|is a| Page
    CollectionPage -->|page:collection| Collection:::page
    PageSeries -.->|is a| Collection
    Collection -->|page:endpoint| Queryable:::resource
    File -->|file:format| Format:::file

    classDef site fill:#6b3fa0,stroke:#4a2b70,color:#ffffff
    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef file fill:#9a4a00,stroke:#6b3300,color:#ffffff
    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
```

- A solid arrow is a property.
- A dotted arrow means "is a": the class is a subclass of the one it points to.


## Two kinds of class

**What something is**: a `Page`, an `Author`, a `File`. Things on a site have one of these as their type.

**What something can have**: a class whose name ends in `-able`, such as `Datable` or `Versionable`. Each comes with a few properties, and its subclasses can have them too. They are optional: a page is `Translatable` even without a translation. What a thing *must* have, such as a page its title, is for the [shapes](https://github.com/rdf-link/site/tree/main/shapes).


## What things can have

Most of these classes stand alone. Three build on `Identifiable`, and `Referenceable` on `Describable` too:

```mermaid
flowchart BT
    Dereferenceable:::resource -.-> Identifiable:::resource
    Referenceable:::resource -.-> Identifiable
    Referenceable -.-> Describable:::resource
    Datable:::resource ~~~ Publishable:::resource
    Taggable:::resource ~~~ Translatable:::resource
    Versionable:::resource ~~~ Orderable:::resource
    Queryable:::resource

    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
```

| Class | In short | Its properties |
| --- | --- | --- |
| `Identifiable` | Has a name of its own | `identifier`, `urn` |
| `Dereferenceable` | Is found at an address | `url` |
| `Describable` | Has a title | `title`, `description` |
| `Referenceable` | Can be linked to, such as in a menu | `icon` |
| `Datable` | Has dates | `dateCreated`, `dateIssued`, `dateModified` |
| `Publishable` | Is published or not, always or between dates | `isPublished`, `publishStartDate`, `publishEndDate` |
| `Taggable` | Has tags | `tag` |
| `Translatable` | Is in a language, and can be in others | `language`, `translation` |
| `Versionable` | Has versions, or is one | `versionNumber`, `version`, `versionOf`, `versionHistory`, `priorVersion`, `isReplacedBy`, `changelog`, `gitSourceControlUri` |
| `Orderable` | Has members that can be put in order | `orderBy` |
| `Queryable` | Answers queries | None |

### Which thing can have what

Each thing can have the properties of every class that is ticked. Its subclasses can too: an `Article` has all that a `Page` does.

| | `Page` | `Collection` | `Reference` | `File` | `Endpoint` | `Site` | `Tag` | `Author` | `PageContribution` |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `Identifiable` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | |
| `Describable` | ✓ | ✓ | ✓ | | ✓ | ✓ | ✓ | | ✓ |
| `Dereferenceable` | ✓ | | | ✓ | ✓ | | | | |
| `Referenceable` | ✓ | ✓ | ✓ | | | | | | |
| `Datable` | ✓ | | ✓ | ✓ | | | | | |
| `Publishable` | ✓ | | | ✓ | | | | | |
| `Taggable` | ✓ | | ✓ | | | | | | |
| `Translatable` | ✓ | | | | | | | | |
| `Versionable` | ✓ | | | | | ✓ | | | |
| `Orderable` | | ✓ | | | | | | | |
| `Queryable` | | | | | ✓ | | | | |

Two have properties of their own for what looks missing here: an `Author` has an `authorName` rather than a title, and a `Site` has its own `site:url`, which is always a full address.


## Pages

```mermaid
flowchart BT
    Article:::page -.-> Page:::page
    Documentation:::page -.-> Page
    CollectionPage:::page -.-> Page
    RobotsPage:::page -.-> Page
    FeedPage:::page -.-> CollectionPage

    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
```

| Class | What it is |
| --- | --- |
| `Article` | A piece of writing by an author |
| `Documentation` | An explanation of how something works, or how to use it |
| `CollectionPage` | A page that shows the members of a collection |
| `FeedPage` | The latest pages, for feed readers |
| `RobotsPage` | The rules for crawlers |

Two have plain values of their own: a `CollectionPage` has a `pageSize`, and a `RobotsPage` has `allowedUserAgent` and `disallowedUserAgent`.

### What a page links to

```mermaid
flowchart LR
    Page:::page

    Page -->|page:author| Author:::page
    Page -->|page:contribution| PageContribution:::page
    PageContribution -->|page:author| Author
    Page -->|page:series| PageSeries:::page
    Page -->|page:status| PageStatus:::page
    Page -->|page:headingStyle| HeadingStyle:::page
    Page -->|"page:breadcrumb, in order<br>page:citation<br>page:related"| Referenceable:::resource
    Page -->|resource:tag| Tag:::resource
    Page -->|page:about| Resource["rdfs:Resource"]:::other
    Page -->|"page:content<br>page:image<br>page:script"| File:::file
    Page -->|file:format| Format:::file

    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef file fill:#9a4a00,stroke:#6b3300,color:#ffffff
    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
    classDef other fill:#5a5f66,stroke:#3d4146,color:#ffffff
```

Its other properties are plain values:

| For | Properties |
| --- | --- |
| Where it is listed | `inFeed`, `inSearch`, `inSitemap` |
| Its outline | `outlineMinLevel`, `outlineMaxLevel` |
| How it shows | `template`, `imageDescription` |
| Its reader | `bookmarked` |

An `Author` has an `authorName`, an `authorBio`, an `authorPicture` and, for pages about them elsewhere, `authorLink`. `authorOf` is `page:author` the other way round.


## Collections

A collection is a set of things of one class. It isn't a page, but a `CollectionPage` can show it.

```mermaid
flowchart LR
    CollectionPage:::page -->|page:collection| Collection:::page
    Collection -->|page:memberType| Class["rdfs:Class"]:::other
    Collection -->|page:member| Resource["rdfs:Resource"]:::other
    PageSeries:::page -.->|is a| Collection
    PageSeries -->|page:page, in order| Page:::page

    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef other fill:#5a5f66,stroke:#3d4146,color:#ffffff
```

Its members come from one of three places:

| Members | Where they come from | What says so |
| --- | --- | --- |
| Things of the site, such as its articles | Everything of that type | `page:memberType` |
| The pages of a series | A list, written in order | `page:page` |
| Things from elsewhere | A query, which the reader's browser runs | `page:endpoint`, `page:query`, `page:parameter` |

### Collections from a query

The endpoint is what can be queried. The collection isn't: it only says what to ask, and where.

```mermaid
flowchart LR
    Collection:::page -->|page:endpoint| Queryable:::resource
    Endpoint:::resource -.->|is a| Queryable
    Collection -->|page:query| Query(["SPARQL text"]):::other
    Collection -->|page:parameter| Parameter(["JSON values, by name"]):::other

    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
    classDef other fill:#5a5f66,stroke:#3d4146,color:#ffffff
```

When a reader opens its page:

```mermaid
sequenceDiagram
    actor Reader
    participant Page as CollectionPage
    participant Endpoint

    Reader->>Page: Opens it
    Page->>Endpoint: Sends page:query, with page:parameter
    Endpoint-->>Page: Answers in RDF
    Page-->>Reader: Shows the things of page:memberType
```

For example, this collection has its members from a query:

```turtle
<urn:link:notes:collection:activity-in-hackney> a page:Collection ;
    resource:title "Volunteering in Hackney"@en-gb ;
    page:memberType <https://ns.volunteeringdata.io/Activity> ;
    page:endpoint <https://sparql.volunteeringdata.io/sparql> ;
    page:query "CONSTRUCT { … } WHERE { … }" .

<https://sparql.volunteeringdata.io/sparql> a resource:Endpoint ;
    resource:title "Volunteering Data"@en-gb ;
    resource:url "https://sparql.volunteeringdata.io/sparql"^^xsd:anyURI .
```


### Order

`resource:orderBy` is a list: the first ordering counts most, and the next one decides between members with the same value.

```mermaid
flowchart LR
    Collection:::page -.->|is a| Orderable:::resource
    Orderable -->|resource:orderBy, in order| Ordering:::resource
    Ordering -->|resource:orderProperty| Property["rdf:Property"]:::other
    Ordering -->|resource:orderDirection| OrderDirection:::resource

    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
    classDef other fill:#5a5f66,stroke:#3d4146,color:#ffffff
```


## References

A menu, a breadcrumb or a list of related pages can hold anything `Referenceable`: a page or collection itself, or a `Reference`, which leads to something else and can give it another title or icon.

```mermaid
flowchart BT
    Page:::page -.-> Referenceable:::resource
    Collection:::page -.-> Referenceable
    Reference:::resource -.-> Referenceable
    InternalReference:::resource -.-> Reference
    ExternalReference:::resource -.-> Reference
    Reference -->|resource:target| Resource["rdfs:Resource"]:::other

    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
    classDef other fill:#5a5f66,stroke:#3d4146,color:#ffffff
```

- An `InternalReference` leads to something of the same site.
- An `ExternalReference` leads elsewhere, such as to a page of another site.

Its title, icon and dates are its own, not those of its target.


## Versions

Something with versions keeps one address, and each version can have its own. For example, with a guide at version 1.1:

```mermaid
flowchart TD
    guide["/guide"]:::page
    guide -->|resource:version| v11["/guide/1.1"]:::page
    guide -->|resource:version| v10["/guide/1.0"]:::page
    v11 -->|resource:priorVersion| v10

    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
```

- `resource:versionOf` is the other way round: from a version to what it is a version of.
- `resource:versionHistory` lists all the versions in order, from the current one to the first.
- `resource:isReplacedBy` is for something else taking its place, such as when a page is archived.


## The site

```mermaid
flowchart LR
    Site:::site

    Site -->|site:author| Author:::page
    Site -->|"site:page<br>site:notFoundPage"| Page:::page
    Site -->|site:feed| FeedPage:::page
    Site -->|site:robots| RobotsPage:::page
    Site -->|"site:asset<br>site:favicon<br>site:image<br>site:logo<br>site:script<br>site:stylesheet<br>site:touchIcon"| File:::file
    Site -->|"site:headerNavigation, in order<br>site:footerNavigation, in order<br>site:reference"| Referenceable:::resource
    Site -->|site:searchFilter, in order| Property["rdf:Property"]:::other
    Site -->|site:codeLicense| License["dc:LicenseDocument"]:::other

    classDef site fill:#6b3fa0,stroke:#4a2b70,color:#ffffff
    classDef page fill:#0f5c85,stroke:#0a3f5c,color:#ffffff
    classDef file fill:#9a4a00,stroke:#6b3300,color:#ffffff
    classDef resource fill:#1f6b45,stroke:#144a2f,color:#ffffff
    classDef other fill:#5a5f66,stroke:#3d4146,color:#ffffff
```

Its plain values are `url`, `namespacePrefix`, `namespaceUri`, `themeColor`, `imageDescription` and `copyrightNotice`.


## Fixed values

Some classes are lists of terms to choose from, each a `skos:Concept`:

| Class | Its terms | Used by |
| --- | --- | --- |
| `page:PageStatus` | `Draft`, `Stable`, `Archived` | `page:status` |
| `page:HeadingStyle` | `Numbered` | `page:headingStyle` |
| `resource:OrderDirection` | `Ascending`, `Descending` | `resource:orderDirection` |
| `file:Format` | `Html`, `Markdown`, `Turtle` and others | `file:format` |

A `Format` also has a `mediaType`, such as `text/turtle`, and an `extension`, such as `ttl`.

`resource:Tag` is a `skos:Concept` too, but each site has its own.


## In other vocabularies

Tools that don't know these terms can still understand a site, as its classes are subclasses of well-known ones:

| Class | Is also |
| --- | --- |
| `site:Site` | `schema:WebSite` |
| `page:Page` | `schema:WebPage` |
| `page:Article` | `schema:Article` |
| `page:Documentation` | `schema:TechArticle` |
| `page:CollectionPage` | `schema:CollectionPage` |
| `page:Collection` | `dcmitype:Collection` |
| `page:PageSeries` | `schema:CreativeWorkSeries` |
| `page:Author` | `dc:Agent`, `foaf:Agent`, `schema:Person` |
| `page:PageStatus`, `resource:OrderDirection`, `resource:Tag` | `schema:DefinedTerm` |
| `file:File` | `schema:MediaObject` |
| `file:Format` | `dc:FileFormat` |

Many of the properties build on well-known ones in the same way: `resource:title` is also a `dc:title`, a `schema:name` and an `rdfs:label`.
