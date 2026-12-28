/* A mistake in a site's files, rather than in this package */
export class SiteError extends Error {}

/* With all of them at once, one to a line */
export function stopFor(problems: string[]): void {
  if (problems.length > 0) throw new SiteError(`The site has ${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}:\n${problems.map((problem) => `- ${problem}`).join('\n')}`)
}
