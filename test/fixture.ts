/* A site in a temporary folder, removed after the test: a few pages by
   default, with any files given, by path, added or replaced. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { TestContext } from 'node:test'
import { loadSite, type ISite, type Mode } from '../src/mod.ts'

const FILES: Record<string, string> = {
  'config.md': `---
title: Test site
description: A site for tests.
url: https://example.org
author: ada
themeColor: "#000"
defaults:
  - language: en-GB
    status: Draft
    inFeed: false
  - pageType: Article
    inFeed: true
    outlineMinLevel: 2
---
`,
  'data/author.yml': 'ada:\n  authorName: Ada\n',
  'data/page-collection.yml': '',
  'data/page-external.yml': 'example:\n  title: Example\n  url: https://example.com/\n',
  'data/page-internal.yml': 'feed:\n  url: /feed.xml\ntop:\n  title: Back to top\n  url: "#body"\n',
  'data/page-series.yml': '',
  'page/one.md': '---\ntype: Article\ntitle: One\ndateIssued: 2026-01-01\n---\n\nFirst.\n',
  'page/two.md': '---\ntype: Article\ntitle: Two\ndateIssued: 2026-01-02T10:00:00Z\n---\n\nSecond.\n',
  'page/help.md': '---\ntype: Documentation\ntitle: Help\n---\n\nHelp.\n',
}

export async function siteWith(test: TestContext, files: Record<string, string> = {}, mode?: Mode): Promise<ISite> {
  const folder = await mkdtemp(path.join(tmpdir(), 'site-'))
  test.after(() => rm(folder, { recursive: true }))
  for (const [name, content] of Object.entries({ ...FILES, ...files })) {
    const file = path.join(folder, name)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, content)
  }
  return loadSite(folder, mode)
}
