/* The Turtle of a page: its own graph, which has all that has its address there, and the collection that it
   shows. That of the homepage has the rest of the site too, such as its references, and the pages
   without Turtle. Each also describes what it names that has no page of its own, such as its authors and
   its tags, as their URNs lead nowhere. It links to the shapes of the site's own types: see shapes.ts. */
import type { Page } from '../../object/page/mod.ts'
import { DataFactory, Store, type Quad, type Quad_Subject, type Term } from 'n3'
import { turtle } from '../../utils/turtle.ts'
import type { View } from '../../view/mod.ts'
import { FILE, RESOURCE } from '../../vocabulary/mod.ts'

export default function ttl(page: Page, view: View): string {
  // Defaults
  const { publication: { graphs }, site } = view
  const others = page.url === '/' ? withoutTurtle(view) : []
  const document = new Store([graphs.get(page.value)!, ...others].flatMap((graph) => [...graph]))
  const described = (subject: Term, predicate?: string) => [...site.dataset.match(subject as Quad_Subject, predicate === undefined ? undefined : DataFactory.namedNode(predicate))] as Quad[]
  /* With an identifier, and elsewhere than at an address of the site, where pages and files are */
  const isNamed = (thing: Term) => thing.termType === 'NamedNode' && !thing.value.startsWith(site.absolute('/')) && described(thing, RESOURCE.identifier).length > 0
  const named = document.getObjects(null, null, null).filter(isNamed)
  /* Those that it finds along the way are added to the end. Their lists are only where they are themselves, as the
     same list in two files would be two lists */
  for (const thing of named) {
    const quads = described(thing).filter(({ object }) => object.termType !== 'BlankNode')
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
