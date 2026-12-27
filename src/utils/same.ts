/* Whether two objects are of the same thing. Each time that a property is read, its value is
   another object, so they are never one and the same */
export const isSame = (one: { value: string } | undefined, other: { value: string } | undefined) => one !== undefined && one.value === other?.value
