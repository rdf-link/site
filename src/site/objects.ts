/* The classes that the things of a site have, for it to have objects of them: those that every site
   has, and the site's own types. */
import type { TermWrapper } from '@rdfjs/wrapper'
import { Author, Collection, CollectionPage, FeedPage, Page, PageSeries, RobotsPage } from '@rdf-link/object/page'
import { Reference } from '@rdf-link/object/resource'
import { PAGE, RESOURCE } from '@rdf-link/vocabulary'
import { Entry } from '../type/entry.ts'
import type { OwnType } from '../type/own-type.ts'
import { as } from '../utils/thing.ts'
import { localName } from '../utils/words.ts'
import { ENTRIES, MEMBER_KINDS, PAGES, type IMemberKind } from './member.ts'

/* By class, for what every site has */
const OBJECTS = new Map<string, new (...values: any[]) => TermWrapper>([
  [PAGE.Author, Author],
  [PAGE.Collection, Collection],
  [PAGE.CollectionPage, CollectionPage],
  [PAGE.FeedPage, FeedPage],
  [PAGE.PageSeries, PageSeries],
  [PAGE.RobotsPage, RobotsPage],
  [RESOURCE.ExternalReference, Reference],
  [RESOURCE.InternalReference, Reference],
])

/* The types that a page can have, but for one of the site's own */
const PAGE_CLASSES: string[] = [PAGE.Article, PAGE.CollectionPage, PAGE.Documentation, PAGE.FeedPage, PAGE.RobotsPage, PAGE.Page]

export class Types {
  /* By class */
  readonly #own: Map<string, OwnType>

  constructor(own: OwnType[]) {
    this.#own = new Map(own.map((type) => [type.class, type]))
  }

  /* The object of a thing, of the class of its type. One that isn't of a type that every site has is
     of the site's own data */
  object<Kind extends TermWrapper = Page>(thing: TermWrapper): Kind {
    const { types } = as(Page, thing)
    const found = this.of({ types })?.Object ?? [...types].map((type) => OBJECTS.get(type)).find(Boolean) ?? ([...types].some((type) => PAGE_CLASSES.includes(type)) ? Page : Entry)
    return as(found, thing) as TermWrapper as Kind
  }

  /* The type of the site's own that a thing is of */
  of({ types }: Pick<Page, 'types'>): OwnType | undefined {
    return [...types].map((type) => this.#own.get(type)).find(Boolean)
  }

  /* The name of the type of a page, such as Article, or one of the site's own */
  nameOf(page: Page): string {
    return this.of(page)?.name ?? localName(PAGE_CLASSES.find((type) => page.types.has(type)) ?? PAGE.Page)
  }

  /* The members of a collection, each an object of its class, in the order that lists have them:
     pages by date, newest first, and references by when they were added, authors and series by
     name, and the site's own data as it is written. A series has an order of its own */
  members<Kind extends TermWrapper = Page>(collection: Collection): Kind[] {
    if (collection instanceof PageSeries) return [...collection.pages ?? []].map((page) => this.object<Kind>(page))
    return [...collection.members].map((member) => this.object<Kind>(member)).sort(this.kindOf(collection).compare)
  }

  /* What the members of a collection, or a series, are */
  kindOf(collection: Collection): IMemberKind {
    const [memberType] = collection.memberTypes
    /* A series has none */
    if (!memberType) return PAGES
    const own = this.#own.get(memberType)
    if (own) return own.isPage ? PAGES : ENTRIES
    return MEMBER_KINDS.get(memberType) ?? ENTRIES
  }

  /* The type of the site's own that the members of a collection are of */
  memberTypeOf({ memberTypes }: Collection): OwnType | undefined {
    return [...memberTypes].map((type) => this.#own.get(type)).find(Boolean)
  }
}
