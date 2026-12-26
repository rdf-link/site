/* Which of the media types that something is available in a request prefers, as its Accept
   header says: https://www.rfc-editor.org/rfc/rfc9110#name-accept. The first of them when
   it has no preference, or takes none. */
export function preferredType(accept: string | undefined, available: string[]): string | undefined {
  const ranges = (accept || '*/*').split(',').map((written) => {
    const [range = '', ...parameters] = written.split(';').map((part) => part.trim().toLowerCase())
    const quality = parameters.find((parameter) => parameter.startsWith('q='))
    return { range, quality: quality ? Number(quality.slice(2)) || 0 : 1 }
  })
  /* The most specific range that a type is in says how much it is wanted */
  const wanted = (type: string) => [type, `${type.split('/')[0]}/*`, '*/*']
    .map((name) => ranges.find(({ range }) => range === name)?.quality).find((quality) => quality !== undefined) ?? 0
  return available.reduce<string | undefined>((best, type) => (best === undefined || wanted(type) > wanted(best) ? type : best), undefined)
}
