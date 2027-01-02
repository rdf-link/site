---
title: Versions
description: How a page keeps its earlier versions, and says what changed in each.
dateIssued: 2027-01-02
---

A page has the version that it is at as its `versionNumber`. An earlier one is a Markdown file of its own, which says what it is a `versionOf`. To make a new version of `page/one.md`:

1. Copy the file as it is, under any other name, such as `page/one-1.0.md`.
1. In the copy, replace `url`, if it has one, with `versionOf`:

   ```yaml
   versionOf: one
   versionNumber: "1.0"
   ```

1. In `page/one.md`, raise the `versionNumber`, say what changes in [`versionNotes`](#changelog), then make the changes.

The current version stays at `/one`, and the earlier one is at `/one/1.0`, unless it has a `url`. It starts with a link to the current version, and both end with a list of all versions, in the order of their numbers, so `1.10` comes before `1.9`.

An earlier version isn't in collections, or on the authors page. It isn't in the feed, in search or in the sitemap either, unless it says so, such as with `inSearch: true`, as those are only [page defaults](/configuration#page-defaults). Search engines are told that the current version is the one to show. When a page is left out of the site, its versions are too.

The build stops when a version has no `versionNumber`, or has that of the current one, and when it is a version of another version, or of a page without a `versionNumber`.

`priorVersion` names earlier versions that are elsewhere, the latest first. They come after those with `versionOf`. It can also name pages of the site, which are then versions of the page too, in that order rather than that of their numbers:

```yaml
versionNumber: "1.1"
priorVersion:
  - versionNumber: "0.9"
    url: https://example.org/one-0.9
gitSourceControlUri: https://github.com/example/one
```

`gitSourceControlUri` is the address of the Git repository with its source. A site has versions too, so its `site.yml` can have one.

In RDF, the page is what all its versions are versions of, so its address stays the same. The current version only has an identifier, its page's address and its number, such as `/one/1.1`, where nothing is published until it is an earlier version. `resource:version` has every version, `resource:versionOf` is its inverse, `resource:priorVersion` goes from a version to those before it, and `resource:versionHistory` lists them from the current one, for a page with a `versionNumber`.

## Changelog

`versionNotes` says what changed since the version before, in Markdown, or in one text for each language:

```yaml
versionNumber: "1.1"
versionNotes: |
  - Explains *versions*.
  - Has a shorter introduction.
```

A page with earlier versions on the site has a changelog, at its address and `/changelog`, such as `/one/changelog`. It has each version, from the current one, with its date, its `versionNotes`, and the differences between its text and that of the version before. These are of the Markdown after the front matter, by line, then by word in lines that are alike. A version that is elsewhere has no differences, as the site doesn't have its text.

The page and its versions link to the changelog. The feed, search and the sitemap don't have it, unless an override of `pageDefaults` for its address says so.

- To have another page as the changelog, name it, or a reference, in the page and in each of its versions: `changelog: one-changes`.
- To have none, leave it empty in the page: `changelog:`.
- To write an introduction, add a page of your own at that address, with `template: changelog`.

In RDF, the notes are the [`adms:versionNotes`](https://www.w3.org/TR/vocab-adms/) of the version, and the page has the changelog as its `resource:changelog`.
