/* The shapes of the site's own types, as Turtle, which that of its pages links to. */
import type { Page } from '../../object/page/mod.ts'
import { turtle } from '../../utils/turtle.ts'
import type { View } from '../../view/mod.ts'

export default function shapes(_file: Page, { publication, site }: View): string {
  return turtle(publication.shapes, site)
}
