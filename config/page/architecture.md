---
title: Architecture
description: How the package is made, and how it builds a site.
dateIssued: 2027-01-02
---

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
- `config`: this documentation, as a site, which `npm start` serves (not in the npm package).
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
