/* What is read from YAML, before it is known to be what it should. */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const entriesOf = (value: unknown): Record<string, unknown> => (isObject(value) ? value : {})
