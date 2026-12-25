# Site

[![npm version](https://img.shields.io/npm/v/@rdf-link/site)](https://www.npmjs.com/package/@rdf-link/site)
[![CI](https://github.com/rdf-link/site/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rdf-link/site/actions/workflows/ci.yml?query=branch%3Amain)
[![MIT license](https://img.shields.io/npm/l/@rdf-link/site)](https://github.com/rdf-link/site/blob/main/LICENSE)

Builds a website from a folder of Markdown pages and data, described with the RDF Link page and site ontologies.

## Use

```bash
# Build the website in content, to public
site build

# Serve it at http://localhost:8080, and build it again and reload open pages on changes
site serve

# With other folders
site build path/to/content path/to/public
```

Pages with `published: false` are left out, as are those with a `dateIssued` in the future. To include the latter, add `--mode dev`.


## Architecture

- `ontology`: terms used to describe a website and its pages.
- `src`: source of the package.
- `test`: tests of the package.
- `dist`: compiled package (not committed).

In `src`:

- `build`: writes the website, and serves it locally.
- `template`: renders the website's files.
  - `layout`: HTML document around every page.
  - `page`: content of each type of page.
  - `defaults`: pages that every site has, with their default properties: articles, authors, series, bookmarks, 404, feed, `robots.txt` and sitemap. `link.ts` has the links that every site has, and `icon.ts` their icons.
  - `element`: smaller parts of layouts and pages.
- `content`: reads the website's `content` and checks it.
- `utils`: shared functions for dates, lists, Markdown, markup and URLs.
- `component`: web components, which run in the browser.
- `style`: stylesheets, combined into one.
- `constant`: shared constants, such as the search filters.
- `type`: shared TypeScript types.

`build`, `content`, `template` and `utils` are modules: each has a `mod.ts` with its exports, and only depends on those after it. `constant` and `type` are too, and any of them can use those.


## Container

```bash
# Build (rebuild if Containerfile or package.json changes)
docker build --file Containerfile --tag site .

# Test
docker run --rm --volume "$PWD":/dist site test

# Serve the website of a sibling folder, such as notes
# http://localhost:8080
# Watch changes to its content or to src
docker run --rm --interactive --tty --publish 8080:8080 --volume "$PWD":/dist --volume "$PWD/../notes":/notes site start -- /notes/content /notes/public
```


## License

This package is released under the [MIT License](LICENSE).

Copyright © 2026 Matthieu Bosquet.
