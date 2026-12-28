/* The versions of the pages of a site, as the front matter of each gives them: its versionNumber, and
   its priorVersion, which are pages of the site, or addresses with a versionNumber. */
import { list } from '../utils/list.ts'
import { entriesOf } from '../utils/object.ts'
import type { IEntry } from './entries.ts'
import type { Values } from './folder.ts'

export function versionsAmong(pages: IEntry[], at: (name: unknown) => string) {
  const described = ({ url, versionNumber }: Values) => ({ id: at(url), versionNumber })
  /* The pages that are an earlier version of another */
  const earlier = new Set(pages.flatMap(({ id, values }) => priorVersions(values).map(({ url }) => at(url)).filter((version) => version !== id)))

  /* The versions of a page are things of their own, that it is what they are versions of: the current
     one, which only has an identifier, such as /guide/1.1, then the earlier ones */
  const ofMain = (id: string, url: string, values: Values): Values => {
    const { versionNumber } = values
    const prior = priorVersions(values).map((version) => ({ ...described(version), versionOf: id }))
    if (!versionNumber) return { priorVersion: null, version: prior }
    const current = at(`${url === '/' ? '' : url}/${encodeURIComponent(String(versionNumber))}`)
    const priorVersion = prior.map((version) => version.id)
    return {
      priorVersion: null,
      version: [{ id: current, type: 'Versionable', versionNumber, versionOf: id, priorVersion }, ...prior],
      versionHistory: [current, ...priorVersion],
    }
  }

  return { of: (id: string, url: string, values: Values): Values => (earlier.has(id) ? { priorVersion: priorVersions(values).map(described) } : ofMain(id, url, values)) }
}

/* Each with its url, whether it is written alone or not */
const priorVersions = ({ priorVersion }: Values): Values[] => list(priorVersion).map((version) => (typeof version === 'string' ? { url: version } : entriesOf(version)))
