---
title: Templates
description: What shows each page, and the styles and components that go with it.
dateIssued: 2027-01-02
---

Every page has a template, which `template` names, whatever the type of the page: `template: poster` is `template/poster.ts`. It comes before the one that `site.yml` has for its type. In [`pageDefaults`](/configuration#page-defaults), it can be for all the pages of a type, or for a default page, such as `/authors`.

These are there for any site, and one of your own with the same name replaces it:

| Name | Content |
| --- | --- |
| `page` | The Markdown of the page, with the properties of a type of your own |
| `article` | The colophon, with the author, dates and tags, then the Markdown |
| `collection` | The Markdown, then the members of the collection |
| `articles`, `authors`, `series` | The members of a [collection page](/collections#collection-pages) |
| `list`, `bookmarks` | A list, for a [part of a page](/pages#templates-in-a-page) |
| `html`, `md`, `ttl` | A page in each format. `html` has the template of the page in it |
| `feed`, `robots`, `sitemap` | The pages with that content |
| `favicon`, `shapes` | The [files](/files#files) with that content |

## Styles and components

A type can have stylesheets and scripts of its own, such as that of a web component which its template shows things with. Declare them in [`data/asset.yml`](/files#files), then name them in `site.yml`:

```yaml
type:
  Event:
    model: model/event.yml
    source: data/event.yml
    template: event
    stylesheet: /css/event.css
    script: /js/event-card.js
```

Here, `template/event.ts` can give an `<event-card>`, which `/js/event-card.js` defines:

```ts
export default ({ title, location }, { html, text }) =>
  html`<event-card heading="${text(title)}" location="${location}"></event-card>`
```

- Each is one address, or a list of them. By default, they are those of the type that it is a subclass of.
- Only the pages that show things of the type load them: those of its type, and those with a list of some, such as the results of a [query](/collections#collections-from-a-query).
- For a single page, name its scripts in its front matter instead: `script: /js/map.js`. In its Markdown, put the opening tag of a component, such as `<my-map>`, alone on its line, or it is in a paragraph.
- A list of the results of a query is a `<query-list>` with the name of the type, so its styles can be for `query-list[type='Event'] ul`.
