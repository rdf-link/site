# Shapes for describing websites in RDF Link

SHACL shapes that check websites.

- [`shapes.trig`](shapes.trig): the shapes `https://shape.rdf.link/site/`, version `https://shape.rdf.link/site/0.1.0`.
- [Ontology](../../ontology/site.trig): the ontology they check, `https://ns.rdf.link/site/`, version `https://ns.rdf.link/site/0.1.0`.
- [`example`](example/) and [`test-manifest.trig`](test-manifest.trig): examples checked against these shapes, and the tests that check them, `https://test.rdf.link/site/0.1.0`.

Validate a site with its authors, as `author` must be the IRI of a `page:Author`. Whether its pages and files are described is not checked, as they can be on another site. The pages themselves are checked by the [page shapes](../page/README.md), the files by the [file shapes](../file/README.md), and titles and descriptions by the [resource shapes](../resource/README.md).

## Shapes

### `SiteShape`

Targets `site:Site`, and the subject of any property whose domain is `site:Site`.

| Property | Constraint |
|---|---|
| `resource:title` | at least one |
| `url` | exactly one `xsd:anyURI`, a full address without a `/` at its end, such as `https://example.org` |
| `asset` | any number, each an IRI |
| `author` | any number, each an IRI of a `page:Author` |
| `codeLicense` | at most one IRI |
| `copyrightNotice` | at most one `xsd:string` |
| `favicon` | at most one IRI |
| `feed` | at most one IRI |
| `footerNavigation` | at most one list, whose members are each an IRI |
| `headerNavigation` | at most one list, whose members are each an IRI |
| `image` | at most one IRI |
| `imageDescription` | language-tagged strings, at most one per language tag |
| `logo` | at most one IRI |
| `notFoundPage` | at most one IRI |
| `page` | any number, each an IRI |
| `namespacePrefix` | at most one `xsd:string` of letters, digits and hyphens, starting with a letter, such as `notes` |
| `namespaceUri` | at most one `xsd:anyURI`, ending in `/` or `#`, such as `https://notes.rdf.link/` |
| `reference` | any number, each an IRI |
| `robots` | at most one IRI |
| `script` | any number, each an IRI |
| `searchFilter` | at most one list, whose members are each one of `rdf:type`, `page:author`, `resource:dateIssued`, `resource:dateModified`, `resource:priorVersion`, `page:series`, `page:status`, `resource:tag`, `resource:versionNumber` |
| `stylesheet` | any number, each an IRI |
| `themeColor` | at most one `xsd:string` |
| `touchIcon` | at most one IRI |
