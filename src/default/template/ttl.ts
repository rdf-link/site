/* The Turtle of a page: its own graph, which has all that has its address there. That of the homepage
   has the rest of the site too, such as its references, and the pages without Turtle.
   Each also describes the references that it names, for it to say where they lead, and the
   collection that it shows, with the site's own data in it. It links to the shapes of the
   site's own types: see shapes.ts. */
import type { Page } from '@rdf-link/object/page'
import { RDF } from '@rdf-link/vocabulary'
import { Store, type Quad_Object } from 'n3'
import { turtle } from '../../utils/turtle.ts'
import type { View } from '../../view/mod.ts'
import { FILE, RESOURCE } from '../../vocabulary/mod.ts'

export default function ttl(page: Page, view: View): string {
  // Defaults
  const { publication: { graphs }, site } = view
  const home = graphs.get(site.absolute('/'))
  const others = page.url === '/' ? withoutTurtle(view) : []
  const document = new Store([graphs.get(page.value)!, ...others].flatMap((graph) => [...graph]))
  /* In the graph of the homepage, unlike pages, and with an identifier, unlike the homepage. The files
     there are only named */
  const isNamed = (thing: Quad_Object) => home?.countQuads(thing, RESOURCE.identifier, null, null) && !home.countQuads(thing, RDF.type, FILE.File, null)
  const named = document.getObjects(null, null, null).filter(isNamed)
  /* Those that it finds along the way are added to the end */
  for (const thing of named) {
    const quads = home!.getQuads(thing, null, null, null)
    document.addQuads(quads)
    named.push(...quads.map(({ object }) => object).filter((object) => isNamed(object) && !named.some((other) => other.equals(object))))
  }

  // Template
  return turtle(document, site)
}

/* The graphs of what has no Turtle of its own */
function withoutTurtle({ publication: { graphs }, site }: View): Store[] {
  const withTurtle = new Set([...site.pages].filter(({ formats }) => [...formats].some(({ value }) => value === FILE.Turtle)).map(({ value }) => value))
  return [...graphs].filter(([address]) => !withTurtle.has(address)).map(([, graph]) => graph)
}
