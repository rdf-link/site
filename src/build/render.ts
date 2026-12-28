/* Writes everything that a site publishes and has a template for: a page as a file for each of its
   formats, and a file whose source is a template. Nothing is written to disk. */
import { Page } from '@rdf-link/object/page'
import { Asset, fileOf, type IPublication } from '../site/mod.ts'
import { View } from '../template/mod.ts'
import { stopFor } from '../utils/error.ts'
import { html } from '../utils/markup.ts'
import { as } from '../utils/thing.ts'
import { templateIn } from './asset.ts'

/* The content of each file, by its name */
export function render(publication: IPublication): Map<string, string> {
  const { site, templates, types } = publication
  const files = new Map<string, string>()
  const problems = new Set<string>()
  /* Text is that of a file which isn't markup, such as Turtle */
  const add = (url: string, thing: Page, name: string, view: View) => {
    const content = view.render(name, thing)
    files.set(url.slice(1), `${typeof content === 'string' ? content : html`${content}`}\n`)
  }

  for (const thing of site.publishables) {
    const report = (problem: string, isOfData = false) => void problems.add(`${isOfData ? 'data' : publication.files.get(thing.value)?.file ?? thing.url}: ${problem}`)
    if (thing instanceof Page) {
      const page = types.object(thing)
      const view = new View(page, publication, report)
      /* A format has its own template, or else is what that of the page gives */
      for (const { extensions } of page.formats) {
        const extension = [...extensions][0]!
        add(fileOf(page, extension), page, Object.hasOwn(templates, extension) ? extension : page.template!, view)
      }
    } else {
      const { sources, url } = as(Asset, thing)
      const name = sources.map(templateIn).find(Boolean)
      const file = as(Page, thing)
      if (name) add(url!, file, name, new View(file, publication, report))
    }
  }
  stopFor([...problems])
  return files
}
