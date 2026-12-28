/* The name of the template that a source is, such as favicon for template/favicon.ts */
export const templateIn = (source: string): string | undefined => /^template\/([^/]+)\.[jt]s$/.exec(source)?.[1]
