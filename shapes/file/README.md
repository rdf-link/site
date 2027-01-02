# Shapes for describing files in RDF Link

SHACL shapes that check files and their formats.

- [`shapes.trig`](shapes.trig): the shapes `https://shape.rdf.link/file/`, version `https://shape.rdf.link/file/0.1.0`.
- [Ontology](../../ontology/file.trig): the ontology they check, `https://ns.rdf.link/file/`, version `https://ns.rdf.link/file/0.1.0`.
- [`example`](example/) and [`test-manifest.trig`](test-manifest.trig): examples checked against these shapes, and the tests that check them, `https://test.rdf.link/file/0.1.0`.

The addresses and dates of files are checked by the [resource shapes](../resource/README.md).

A page can have formats too, so `file:format` alone does not make something a file.

## Shapes

### `FileShape`

Targets `file:File`.

| Property | Constraint |
|---|---|
| `resource:url` | at least one |
| `file:format` | at most one IRI |


### `FormatShape`

Targets `file:Format`, and the subject of any property whose domain is `file:Format`.

| Property | Constraint |
|---|---|
| `file:mediaType` | exactly one `xsd:string` |
| `file:extension` | at least one `xsd:string` |
