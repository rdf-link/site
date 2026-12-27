/* It has no types of its own: these are of what this package uses */
declare module 'shacl-engine' {
  import type { DatasetCore, Term } from '@rdfjs/types'

  interface Pointer {
    term?: Term
  }

  export interface Result {
    constraintComponent: Term
    focusNode: Pointer
    message: Term[]
    path?: { predicates: Term[] }[]
    value?: Pointer
  }

  export class Validator {
    constructor(shapes: DatasetCore, options: { factory: object })
    validate(data: { dataset: DatasetCore }): Promise<{ conforms: boolean, results: Result[] }>
  }
}
