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

Pages that [aren't published](config/page/pages.md#publication) are left out. To include those that only their dates leave out, add `--mode dev`.


## Documentation

The documentation is a site itself, in [`config`](config), which `npm start` [serves](#development):

1. [Configuration](config/page/configuration.md): what is in the folder of a site, its settings, and the defaults of its pages.
1. [Pages](config/page/pages.md): the pages that every site has, when pages are published, and what they can have and link to.
1. [Versions](config/page/versions.md): how a page keeps its earlier versions, and says what changed in each.
1. [Collections](config/page/collections.md): sets of things, such as articles, authors or events, and the pages that show them.
1. [Your own types](config/page/types.md): how to describe things, and pages, of your own.
1. [Templates](config/page/templates.md): what shows each page, and the styles and components that go with it.
1. [Files and formats](config/page/files.md): the files that a site publishes, the formats of its pages, and how it works as an app.
1. [The model](config/page/model.md): what a site is made of, in pictures: its classes, what each can have, and how they link to each other.
1. [Architecture](config/page/architecture.md): how the package is made, and how it builds a site.


## Development

```bash
npm install

# Serve the documentation, which is the site in config, at http://localhost:8080
# Watch changes to it or to src
npm start

# Serve the website of a sibling folder, such as notes
npm start -- ../notes/config ../notes/public

# Test
npm test
```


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
