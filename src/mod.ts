/* The package: builds a website from a folder of Markdown pages and data. This is what a site's
   own files, or a program that builds one, can use. */

// To build a site, or serve it
export { build, loadSite, render, serve, type IBuildOptions, type ILoadedSite } from './build/mod.ts'
export type { Mode } from './read/mod.ts'
export { SiteError } from './utils/error.ts'

// For the files of a site's template and object folders
export type { IObjectExtension } from './type/own-type.ts'
export type { IPublication } from './site/mod.ts'
export type { ITemplate, View } from './template/mod.ts'
