---
title: Your own types
description: How to describe things, and pages, of your own.
dateIssued: 2027-01-02
---

Each has a model, which `site.yml` links to:

```yaml
class: https://schema.org/Event
subClassOf: [Describable, Identifiable]
property:
  title:
    minCount: 1
  url:
    datatype: Url
    maxCount: 1
  startDate:
    datatype: Date
    minCount: 1
    maxCount: 1
  location:
    datatype: Text
    maxCount: 1
```

- `class`: the full address of the class.
- `subClassOf`: one or more types that it is a subclass of, by name, optional. It can have all that they can: `Describable` has `title` and `description`, `Taggable` has [`tag`](/pages#tags), and [`Page`](#your-own-types-of-page) has all that a page does. The shapes of the site say so of its class.
- `property`: its properties, by name, in the order they show, optional. Each has:
  - `path`: its full address, optional. By default, it is its name after what the address of the class starts with, such as `https://schema.org/startDate`.
  - `datatype`: `Boolean`, `Date`, `Integer`, `Json`, `LangString`, `Language`, `Markdown`, `Number`, `PositiveInteger`, `Text` or `Url`. A `LangString` can be in several languages, a `Language` is the tag of one, and `Json` is values by name, as they are.
  - `class`: instead of a `datatype`, the type of the things that its values name, such as `Page`, `File` or `Author`.
  - `minCount`: the fewest values it can have, optional. By default, none: with `1`, every entry needs it.
  - `maxCount`: the most values it can have, optional. By default, any number, as a list, or alone if there is one. With `1`, it is never a list.
  - `label`: what it is called, such as `start date`, which shows with a capital letter, optional. By default, it is the property's name in words.

A property from another type, such as `title` above, already has a `path`, and a `datatype` or a `class`. The model can only say more of it.

The types of every site are declared in the same way, in `src/default/model`. A few keys are mostly for them: `extension`, that of the addresses of pages with a single file, `namedBy`, another property that names things, and, for a property, `derived` for one that is worked out rather than written, and `internal` for what no Turtle has.

These keys are the terms of [SHACL](https://www.w3.org/TR/shacl/), as a type says what its entries must have, like a shape does. All have the name of their term, except:

| Key | Term |
| --- | --- |
| `class`, of a type | `sh:targetClass` |
| `subClassOf` | `rdfs:subClassOf` |
| `label` | `sh:name` |

A type can't have the name, or the class, of another.

The build stops on entries that don't have the properties of their type. The page of the collection has its members in its structured data, with these addresses.

Lists show an entry's title and description, then its other properties. To show it another way, name a template in `site.yml`, such as `template: event` for `template/event.ts`. It gets the entry, and what it needs to write HTML, and returns what goes in the list item:

```ts
export default ({ title, startDate, location }, { html, join, text, time, formatDay }) =>
  html`<strong>${text(title)}</strong> ${join([time(startDate, formatDay), location], ', ')}`
```

The second argument has:

- `html`, which escapes the values in it, and `optional`, the same, but nothing when a value is missing.
- `join`, for the values there are, with a separator, and `raw`, for markup that is not escaped.
- `text`, for a title or a description, which can be in several languages: that of the page.
- `link`, for a link to a page, a reference, an author, a collection, a series, or something of your own data, with its title or name. Its options are `text`, to show instead, `asIcon`, to show its icon when it has one, and `attributes`, for others of the element.
- `time`, with `formatDay` or `formatDate`, for a date.
- `list`, for the members of a collection, or series, `content`, for the rendered Markdown of the page, and `renderMarkdown`, for any other.
- `types`, for the [members of a collection](#objects) as objects of their own types.
- `site` and `page`, for anything else.

A template is code, which runs when the site is built. In TypeScript, its type is `ITemplate`.

## Your own types of page

A page is an `Article` unless its front matter has another `type`: `CollectionPage`, `Documentation`, `Page`, or one of your own, which is a `Page` with what you declare. With `Recipe: { model: model/recipe.yml }` in `site.yml`:

```yaml
class: https://schema.org/Recipe
subClassOf: Page
property:
  recipeYield:
    datatype: Text
    label: servings
    maxCount: 1
```

A page with `type: Recipe` can then have a `recipeYield` in its front matter, with all that any page can have. An override of `pageDefaults` can have `targetClass: Recipe`, and a collection `memberType: Recipe`.

The page shows its Markdown, then these properties. A template, such as `template: recipe` for `template/recipe.ts`, replaces both. With `list`, it can show collections, or series, each with a limit, which is optional:

```ts
export default ({ recipeYield }, { content, html, list }) => html`<p>Servings: ${recipeYield}</p>
  ${content}
  <h2 id="events">Events</h2>
  ${list('event', 3)}`
```

Its class has to be its own: no other type, of the site or of every site, can have the same.


## Objects

Templates get objects, whose classes are in [`src/object`](https://github.com/rdf-link/site/tree/main/src/object): `Page`, `Author`, `Referenceable` and so on. TypeScript can import them from `@rdf-link/site/object`. Their properties are the RDF of the site, so what a page refers to is an object too: `[...page.authors].map(({ name }) => name)`. RDF has no order for several values, so sort those that need one. `site` and `types` also have:

| | |
| --- | --- |
| `site.page('/one')` | The page at an address |
| `site.author('ada')`, `site.collection('event')` | An author, and a collection or a series, by identifier |
| `site.iri('one')` | The URI of what has an identifier |
| `site.local(address)`, `site.absolute(url)` | An address on the site from a full one, and the other way around |
| `types.members(collection)` | The members of a collection, as objects, in the order that lists show them |
| `types.object(page)` | A thing as an object of its own type, with the properties that it declares |
| `types.nameOf(page)` | The name of the type of a page |

The things of your own types are objects as well: `model/event.yml` gives a class that extends `Page` with a property for each that it declares: one value with a `maxCount` of `1`, or else a `Set`. Dates are JavaScript's, with their `text` as written, things, such as files and pages, are objects, and the others are text, numbers, `true` or `false`.

To give them more, link to a file as the `object` of the type, such as `object: object/event.ts`. It gets that class and returns one that extends it:

```ts
export default (Event) => class extends Event {
  get isOver() {
    return (this.endDate ?? this.startDate) < new Date()
  }
}
```
