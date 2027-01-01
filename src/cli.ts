#!/usr/bin/env node
/* Builds or serves a site from the command line, as site once installed, or
   as node src/cli.ts here:

   site build [source] [output] [--mode dev|prod]
   site serve [source] [output] [--mode dev|prod]

   The source is config by default, and the output public. The mode is prod by
   default, which leaves out the pages with a dateIssued in the future: dev has
   them. Both leave out those with isPublished: false. */
import path from 'node:path'
import { parseArgs } from 'node:util'
import { build, serve, SiteError, type IBuildOptions, type Mode } from './mod.ts'

const commands: Record<string, (options: IBuildOptions) => Promise<void>> = { build, serve }

const isMode = (mode: string): mode is Mode => mode === 'dev' || mode === 'prod'

/* The command to run, or nothing when it isn't written as above */
function readCommand(): (() => Promise<void>) | undefined {
  try {
    const { positionals, values: { mode } } = parseArgs({ allowPositionals: true, options: { mode: { type: 'string', default: 'prod' } } })
    const [name = '', source = 'config', output = 'public'] = positionals
    const command = Object.hasOwn(commands, name) ? commands[name] : undefined
    return command && isMode(mode) ? () => command({ source: path.resolve(source), output: path.resolve(output), mode }) : undefined
  } catch {
    /* An option that there isn't */
    return undefined
  }
}

const run = readCommand()
if (run) {
  try {
    await run()
  } catch (error) {
    /* Where in this package it was found is of no use to fix a site */
    if (!(error instanceof SiteError)) throw error
    console.error(error.message)
    process.exitCode = 1
  }
} else {
  console.error('Usage: site build|serve [source] [output] [--mode dev|prod]')
  process.exitCode = 1
}
