/* The templates that every site has, by the names that its pages, its data and its Markdown give them. A
   file of the site's template folder with the same name replaces one. Those named after the
   extension of a format, html, md and ttl, write the file of any page in it: that of html
   is the whole document, around what the template of the page gives. */
import article from './article.ts'
import bookmarks from './bookmarks.ts'
import collection from './collection.ts'
import favicon from './favicon.ts'
import feed from './feed.ts'
import html from './html.ts'
import list from './list.ts'
import md from './md.ts'
import page from './page.ts'
import robots from './robots.ts'
import shapes from './shapes.ts'
import sitemap from './sitemap.ts'
import ttl from './ttl.ts'
import type { ITemplate } from './view.ts'

export const TEMPLATES: Record<string, ITemplate> = { article, bookmarks, collection, favicon, feed, html, list, md, page, robots, shapes, sitemap, ttl }

export { View, type ITemplate } from './view.ts'
