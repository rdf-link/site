# Shapes for describing what resources have in common in RDF Link

SHACL shapes that check the identifiers, addresses, dates, titles, languages, publication, endpoints, references and versions of resources of any kind.

- [`shapes.trig`](shapes.trig): the shapes `https://shape.rdf.link/resource/`, version `https://shape.rdf.link/resource/0.1.0`.
- [Ontology](../../ontology/resource.trig): the ontology they check, `https://ns.rdf.link/resource/`, version `https://ns.rdf.link/resource/0.1.0`.
- [`example`](example/) and [`test-manifest.trig`](test-manifest.trig): examples checked against these shapes, and the tests that check them, `https://test.rdf.link/resource/0.1.0`.

They target the subjects of their properties, so they check pages, files and links without needing to know that these are subclasses. Load them together with the [page](../page/README.md), [file](../file/README.md) and [site](../site/README.md) shapes, which leave these properties to them.

## Shapes

### `DatableShape`

Targets `resource:Datable`, and the subject of any property whose domain is `resource:Datable`.

| Property | Constraint |
|---|---|
| `dateCreated` | at most one `xsd:date` or `xsd:dateTime` |
| `dateIssued` | at most one `xsd:date` or `xsd:dateTime` |
| `dateModified` | at most one `xsd:date` or `xsd:dateTime` |


### `DereferenceableShape`

Targets `resource:Dereferenceable`, and the subject of any property whose domain is `resource:Dereferenceable`.

| Property | Constraint |
|---|---|
| `url` | at most one `xsd:anyURI` |


### `DescribableShape`

Targets `resource:Describable`, and the subject of any property whose domain is `resource:Describable`.

| Property | Constraint |
|---|---|
| `title` | language-tagged strings, at most one per language tag |
| `description` | language-tagged strings, at most one per language tag |


### `EndpointShape`

Targets `resource:Endpoint`.

| Property | Constraint |
|---|---|
| `url` | a full web address, starting with `http://` or `https://` |


### `IdentifiableShape`

Targets `resource:Identifiable`, and the subject of any property whose domain is `resource:Identifiable`.

| Property | Constraint |
|---|---|
| `identifier` | at most one `xsd:string`, without spaces, `?` or `#`, such as `lorem` |
| `urn` | at most one `xsd:anyURI`, which is a URN, such as `urn:link:example` |


### `OrderableShape`

Targets `resource:Orderable`, and the subject of any property whose domain is `resource:Orderable`.

| Property | Constraint |
|---|---|
| `orderBy` | at most one list, whose members are each a `resource:Ordering` |


### `OrderingShape`

Targets `resource:Ordering`, and the subject of any property whose domain is `resource:Ordering`.

| Property | Constraint |
|---|---|
| `orderProperty` | exactly one IRI |
| `orderDirection` | at most one of `resource:Ascending`, `resource:Descending` |


### `PublishableShape`

Targets `resource:Publishable`, and the subject of any property whose domain is `resource:Publishable`.

| Property | Constraint |
|---|---|
| `isPublished` | at most one `xsd:boolean` |
| `publishEndDate` | at most one `xsd:date` or `xsd:dateTime` |
| `publishStartDate` | at most one `xsd:date` or `xsd:dateTime` |


### `ReferenceableShape`

Targets `resource:Referenceable`, such as a page, and the subject of any property whose domain is `resource:Referenceable`.

| Property | Constraint |
|---|---|
| `icon` | at most one IRI |


### `ReferenceShape`

Targets `resource:Reference`, `resource:InternalReference` and `resource:ExternalReference`, and the subject of `resource:target`.

A reference is identified by a URN of any kind, such as `urn:link:notes:reference:example` or a `urn:uuid:`, rather than by the address of what it is to.

| Property | Constraint |
|---|---|
| `target` | exactly one IRI |


### `TagShape`

Targets `resource:Tag`.

| Property | Constraint |
|---|---|
| `title` | at least one |


### `TaggableShape`

Targets `resource:Taggable`, and the subject of any property whose domain is `resource:Taggable`.

| Property | Constraint |
|---|---|
| `tag` | any number, each an IRI of a `resource:Tag` |


### `TranslatableShape`

Targets `resource:Translatable`, and the subject of any property whose domain is `resource:Translatable`.

| Property | Constraint |
|---|---|
| `language` | at most one language tag, such as `en` or `pt-BR` |
| `translation` | any number, each an IRI of something that states its `language` |


### `VersionableShape`

Targets `resource:Versionable`, and the subject of any property whose domain is `resource:Versionable`.

| Property | Constraint |
|---|---|
| `changelog` | at most one IRI |
| `gitSourceControlUri` | at most one `xsd:anyURI`, a full web address, starting with `http://` or `https://` |
| `isReplacedBy` | at most one IRI |
| `priorVersion` | any number, each an IRI |
| `version` | any number, each an IRI |
| `versionHistory` | at most one list, whose members are each an IRI |
| `versionNumber` | at most one `xsd:string` |
| `versionOf` | at most one IRI |
