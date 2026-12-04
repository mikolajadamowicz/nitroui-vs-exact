import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { adapters } from './frameworks'
import type { BuildFor } from './frameworks/types'
import { label, ROOT, type Platform, type Target } from './manifest'
import { ensureVariant } from './variants'

// Remembers the last release artifact per target/platform so suites can reuse builds (`--rebuild` forces a new one).
const DB = join(ROOT, 'build-artifacts', 'artifacts.json')
const read = (): Record<string, string> => (existsSync(DB) ? JSON.parse(readFileSync(DB, 'utf8')) : {})

export function releaseArtifact(t: Target, platform: Platform, opts: { rebuild?: boolean; for?: BuildFor } = {}): string {
  ensureVariant(t)
  const target = opts.for ?? 'simulator'
  const key = `${label(t)}:${platform}:${target}`
  const db = read()
  if (!opts.rebuild && db[key] && existsSync(db[key]!)) return db[key]!
  console.log(`\n▶ building ${label(t)} for ${platform} (${target}, release)`)
  const path = adapters[t.framework].build(t, platform, { kind: 'release', for: target })
  mkdirSync(join(ROOT, 'build-artifacts'), { recursive: true })
  writeFileSync(DB, JSON.stringify({ ...read(), [key]: path }, null, 2))
  return path
}
