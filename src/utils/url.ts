/* The full address of one on a site, from the site's own. One on another site
   stays as it is, and without one there is none */
export function absoluteUrl(site: string, url: string): string
export function absoluteUrl(site: string, url: string | null | undefined): string | undefined
export function absoluteUrl(site: string, url: string | null | undefined) {
  if (!url) return undefined
  return /^https?:/.test(url) ? url : site + url
}
