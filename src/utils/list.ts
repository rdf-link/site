/* One value, or a list of them */
export type OneOrMore<Value> = Value | Value[]

/* A property that can have one value or more, or none, as a list */
export function list<Value>(value: OneOrMore<Value> | null | undefined): Value[] {
  if (value === null || value === undefined) return []
  return Array.isArray(value) ? value : [value]
}
