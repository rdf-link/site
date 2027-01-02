/* The stylesheets and scripts that site.yml has for a type, next to a list of things of it, so that only the
   pages that show some load them. A browser loads each once, however many lists a page has. */
import type { Type } from '../../../model/mod.ts'
import { html } from '../../../utils/markup.ts'

export default function typeFiles(type: Type | undefined) {
  return [
    ...(type?.stylesheets ?? []).map((url) => html`<link rel="stylesheet" href="${url}">`),
    ...(type?.scripts ?? []).map((url) => html`<script src="${url}" type="module"></script>`),
  ]
}
