---
title: Files and formats
description: The files that a site publishes, the formats of its pages, and how it works as an app.
dateIssued: 2027-01-02
---

## Files

Every file that a site publishes, besides its pages, is declared in `data/asset.yml`, by its address, with the source that it is made from:

```yaml
/img/photo.jpg:
  source: asset/img/photo.jpg
/css/own.css:
  source:
    - asset/css/colors.css
    - asset/css/layout.css
```

- One source with the same extension is copied.
- Several are combined and minified, in order, for CSS or JavaScript.
- TypeScript is bundled as JavaScript, for an address that ends in `.js`.
- A template, such as `template/favicon.ts`, writes the file.
- The name of an npm package bundles that package, which the site's scripts then share.

A file has one format, which its extension says. `src/default/data/format.yml` has the formats, each with its media type and extensions. Those with a `source`, a template, are the [formats that any page can have](#formats-of-pages). A file with any other extension is published too, without a format.

The build stops when a file in the `asset` folder is in no source, when a source isn't there, and when a property, such as `image`, `script` or `icon`, names a file that isn't declared. It doesn't check files on other sites, or those that Markdown shows.

An icon is a whole SVG file, such as `/icon/own.svg`, but needs `id="root"` on its `svg` element, for pages to show it.

This package declares files of its own in the same way, in `src/default/data/asset.yml`: the stylesheet, the scripts, the icons and the shapes. An entry of yours with the same address replaces one, and one left empty removes it:

```yaml
/js/page-list.js:
```

Templates get all of them as `site.assets`, each with its `url` and `format`.


## Formats of pages

A page is available as HTML, and as Markdown and Turtle too when its `format` says so, by extension. [`pageDefaults`](/configuration#page-defaults) can say it for every page, or for some:

```yaml
pageDefaults:
  format: [html, md, ttl]
```

`/articles` is then published as `articles.html` and `articles.ttl`, and the HTML links to the other. A server that can negotiate chooses between them for `/articles`, by the `Accept` header of the request, as `site serve` does. One that only serves files, such as GitHub Pages, has HTML there, and Turtle at `/articles.ttl`.

The colophon of an article lists its formats, with links to their files.

The Markdown is the page's file, at the page's address: `page/one.md` is at `/one.md`. Its front matter is as written, comments included, followed by the properties that the page has from elsewhere: its `type` and `url`, its `pageDefaults`, its `series`, by the names in `data/page-series.yml`, and the versions before it, as its `priorVersion`. The Turtle links to it with `page:content`.

The Turtle describes the page in the terms of the ontologies, with what it names that has no address of its own, such as its authors and its tags, and the collection that it shows, with its members. That of the homepage describes the site, with its files, its [references](/pages#references) and all else without an address. The order of a collection, or of the pages of a series, is only with the page that shows it, or else the homepage. It has every property of a page, even those that the HTML doesn't show, such as its `status`, but not its text.

`/shapes.ttl` has the [SHACL](https://www.w3.org/TR/shacl/) shapes of its own types, which import [those](https://github.com/rdf-link/site/tree/main/shapes) for files, pages, resources and sites. Each Turtle file links to it with `sh:shapesGraph`. The build checks the site against them all, whatever its formats. Pages refer to things that other pages describe, such as their authors, so a validator needs the Turtle of the whole site together. No page with Turtle can have the address `/shapes`, and the setting `shapesGraph` says where else the file is.

The default 404 page and `/bookmarks` are only HTML, and the feed, `robots.txt` and the sitemap have a single format, which their address says. The Turtle of the homepage describes them, as it does any page without Turtle of its own.


## Without JavaScript

Every page is whole as HTML, and its scripts only add to it. Its `body` has the class `nojs`, which a script removes before anything shows, so a stylesheet can have rules for readers without JavaScript:

```css
.nojs .needs-script {
  display: none;
}
```


## Web app

The same pages are a progressive web app, in browsers that support it, over HTTPS or on `localhost`:

- `/manifest.json` lets readers install the site as an app, with its `title`, `description`, `themeColor`, `favicon` and `touchIcon`. Some browsers only offer to with a large icon, so the `favicon` is best an SVG.
- `/service-worker.js` keeps a copy of each page and file that a reader opens, and shows it when there is no connection. With a connection, everything is from the network, so nothing is out of date. Pages never opened before show `/offline`, and search only finds what it has loaded before.

Both are [files](#files) that a site can replace, or do without, in `data/asset.yml`:

```yaml
/manifest.json:
/service-worker.js:
```
