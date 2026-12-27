import { FILE, PAGE, RDF } from '@rdf-link/vocabulary'
import type { IDefaultTypeEntry } from '../type/mod.ts'
import { FULL_ADDRESS, LANGUAGE_TAG } from './pattern.ts'

/* What the front matter of any page can have. Article and CollectionPage, in the
   templates, have the same, though collection and pageSize are only for the
   latter. The values that type takes depend on the site's own types of page: see
   content/check.ts */
export const Page = {
  class: PAGE.Page,
  property: {
    title: { path: PAGE.title, label: 'title', datatype: 'LangString', uniqueLang: true, minCount: 1 },
    description: { path: PAGE.description, label: 'description', datatype: 'LangString', uniqueLang: true },
    type: { path: RDF.type, label: 'type', datatype: 'Text', maxCount: 1 },
    url: {
      path: PAGE.url,
      label: 'URL',
      datatype: 'Url',
      pattern: String.raw`^/([^\s?#]*[^\s?#/])?$`,
      message: 'an address on this site, such as /articles',
      maxCount: 1,
    },
    /* By extension, as in config/format.yml */
    format: { path: FILE.format, label: 'format', datatype: 'Text', in: ['html', 'md', 'ttl'] },
    author: { path: PAGE.author, label: 'author', class: 'Author' },
    contribution: { path: PAGE.contribution, label: 'contribution', node: 'PageContribution' },
    about: { path: PAGE.about, label: 'about', datatype: 'Url', ...FULL_ADDRESS },
    tag: { path: PAGE.tag, label: 'tag', datatype: 'Text' },
    language: { path: PAGE.language, label: 'language', datatype: 'Text', ...LANGUAGE_TAG, maxCount: 1 },
    image: { path: PAGE.image, label: 'image', datatype: 'File', maxCount: 1 },
    imageDescription: { path: PAGE.imageDescription, label: 'image description', datatype: 'LangString', uniqueLang: true },
    dateCreated: { path: PAGE.dateCreated, label: 'date created', datatype: 'Date', maxCount: 1 },
    dateIssued: { path: PAGE.dateIssued, label: 'date issued', datatype: 'Date', maxCount: 1 },
    dateModified: { path: PAGE.dateModified, label: 'date modified', datatype: 'Date', maxCount: 1 },
    version: { path: PAGE.version, label: 'version', datatype: 'Text', maxCount: 1 },
    status: { path: PAGE.status, label: 'status', datatype: 'Text', in: ['Draft', 'Stable', 'Archived'], maxCount: 1 },
    /* An address alone, or with its version */
    priorVersion: {
      path: PAGE.priorVersion,
      label: 'prior version',
      datatype: 'Text',
      property: {
        version: { path: PAGE.version, label: 'version', datatype: 'Text', maxCount: 1 },
        url: { path: PAGE.url, label: 'URL', datatype: 'Text', minCount: 1, maxCount: 1 },
      },
    },
    isReplacedBy: { path: PAGE.isReplacedBy, label: 'is replaced by', class: 'Link', maxCount: 1 },
    translation: {
      path: PAGE.translation,
      label: 'translation',
      property: {
        language: { path: PAGE.language, label: 'language', datatype: 'Text', ...LANGUAGE_TAG, minCount: 1, maxCount: 1 },
        url: { path: PAGE.url, label: 'URL', datatype: 'Text', minCount: 1, maxCount: 1 },
      },
    },
    parent: { path: PAGE.parent, label: 'parent', class: 'Page' },
    related: { path: PAGE.related, label: 'related', class: 'Link' },
    citation: { path: PAGE.citation, label: 'citation', class: 'Link' },
    collection: { path: PAGE.collection, label: 'collection', class: 'Collection', maxCount: 1 },
    pageSize: { path: PAGE.pageSize, label: 'page size', datatype: 'Integer', minInclusive: 1, message: 'a whole number, from 1', maxCount: 1 },
    headingStyle: { path: PAGE.headingStyle, label: 'heading style', datatype: 'Text', in: ['Numbered'], maxCount: 1 },
    /* The name of a file in the site's template folder, instead of the one for its type */
    template: { path: PAGE.template, label: 'template', datatype: 'Text', maxCount: 1 },
    outlineMinLevel: {
      path: PAGE.outlineMinLevel,
      label: 'outline minimum level',
      datatype: 'Integer',
      minInclusive: 1,
      maxInclusive: 6,
      message: 'a heading level, from 1 to 6',
      maxCount: 1,
    },
    outlineMaxLevel: {
      path: PAGE.outlineMaxLevel,
      label: 'outline maximum level',
      datatype: 'Integer',
      minInclusive: 1,
      maxInclusive: 6,
      message: 'a heading level, from 1 to 6',
      maxCount: 1,
    },
    script: { path: PAGE.script, label: 'script', datatype: 'File' },
    published: { path: PAGE.published, label: 'published', datatype: 'Boolean', maxCount: 1 },
    inFeed: { path: PAGE.inFeed, label: 'in feed', datatype: 'Boolean', maxCount: 1 },
    inSearch: { path: PAGE.inSearch, label: 'in search', datatype: 'Boolean', maxCount: 1 },
    inSitemap: { path: PAGE.inSitemap, label: 'in sitemap', datatype: 'Boolean', maxCount: 1 },
  },
} as const satisfies IDefaultTypeEntry
