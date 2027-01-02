import { Describable } from './Describable.ts'
import { identifiable } from './Identifiable.ts'

/**
 * A subject that things can be grouped by (`resource:Tag`), with a title in each language.
 *
 * @see https://ns.rdf.link/resource/Tag
 */
export class Tag extends identifiable(Describable) {}
