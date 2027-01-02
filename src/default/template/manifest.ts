/* The web app manifest, with which browsers can install the site as an app:
   https://www.w3.org/TR/appmanifest/ */
import type { Page } from '../../object/page/mod.ts'
import type { View } from '../../view/mod.ts'

export default function manifest(_file: Page, { site, text }: View): string {
  // Defaults
  const { favicon, themeColor, touchIcon } = site
  const icons = [
    /* Only an SVG is of any size: browsers find out that of another */
    favicon && { src: site.local(favicon.value), type: favicon.format?.mediaType, sizes: favicon.format?.mediaType === 'image/svg+xml' ? 'any' : undefined },
    touchIcon && { src: site.local(touchIcon.value), type: touchIcon.format?.mediaType, sizes: '180x180' },
  ].filter(Boolean)

  // Template
  return JSON.stringify({
    id: '/',
    name: text(site.title),
    description: text(site.description),
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: themeColor,
    background_color: themeColor,
    icons,
  }, null, 2)
}
