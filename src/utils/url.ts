/* The address of a page from what names it: that, or its identifier */
export const pageUrl = (name: string) => (/^(\/|https?:)/.test(name) ? name : `/${name}`)

/* That of a file, in lower case and without the dot, such as ttl. Undefined for a page */
export const extensionOf = (url: string): string | undefined => /\.([a-z][a-z0-9]*)$/i.exec(url)?.[1]?.toLowerCase()

/* The address of the file of a page in a format, by its extension. One that has an extension is that of
   its only file */
export const fileUrl = (url: string, extension: string) => (extensionOf(url) ? url : `${url === '/' ? '/index' : url}.${extension}`)

/* Those that any page can have, the first of which each has. Others are of a page whose address has
   their extension */
export const PAGE_FORMATS = ['html', 'md', 'ttl']
