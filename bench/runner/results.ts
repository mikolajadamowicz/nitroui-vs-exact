import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { join } from 'node:path'
import type { Environment } from './env'
import { ROOT, type Platform } from './manifest'
import { stats, type Stats } from './stats'

export type Row = {
  suite: string
  app: string
  framework: string
  platform: Platform
  /** e.g. ttid, ttfd, frameDurationCpuMs_p50, apkBytes, cleanBuildMs */
  metric: string
  unit: 'ms' | 'bytes' | 'kB' | '%' | 'count' | 's'
  values: number[]
  stats: Stats
  /** How it was measured (macrobenchmark, am-start, xctest, ...). */
  method: string
  /** Extra detail, e.g. startup mode or scenario name. */
  variant?: string
  /** docs/METHODOLOGY.md version the row was measured under; rows without it are version 1. */
  methodologyVersion?: number
}

/**
 * Bump when a change makes new numbers incomparable with old ones (a marker moved, a clock changed). The report keeps
 * older rows out of the headline. 2: iOS TTFD from the app's clock, partial compilation, hello FullyDrawn, variants.
 */
export const METHODOLOGY_VERSION = 2

export class RunContext {
  readonly id: string
  readonly dir: string
  constructor(id?: string) {
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16)
    this.id = id ?? `${stamp}-${hostname().split('.')[0]!.toLowerCase().replace(/[^a-z0-9-]/g, '')}`
    this.dir = join(ROOT, 'results', this.id)
    mkdirSync(join(this.dir, 'raw'), { recursive: true })
  }

  writeEnv(env: Environment, platform: Platform) {
    const path = join(this.dir, 'env.json')
    const prev = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
    // One env.json per run; each platform section is filled by the suite that used it.
    writeFileSync(path, JSON.stringify({ ...prev, ...env, methodologyVersion: METHODOLOGY_VERSION, ios: env.ios ?? prev.ios, android: env.android ?? prev.android, [`${platform}CapturedAt`]: env.capturedAt }, null, 2))
  }

  /** Records a round that started at a different thermal state than the run. */
  noteThermal(platform: Platform, round: number, state: string | undefined) {
    const path = join(this.dir, 'env.json')
    const prev = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
    const notes = [...(prev.thermalChanges ?? []), { platform, round, state: state ?? 'unknown', at: new Date().toISOString() }]
    writeFileSync(path, JSON.stringify({ ...prev, thermalChanges: notes }, null, 2))
  }

  add(rows: Omit<Row, 'stats'>[]) {
    const path = join(this.dir, 'results.json')
    const prev: Row[] = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : []
    const next = [...prev, ...rows.filter((r) => r.values.length).map((r) => ({ ...r, methodologyVersion: METHODOLOGY_VERSION, stats: stats(r.values) }))]
    writeFileSync(path, JSON.stringify(next, null, 2))
    for (const r of rows) if (r.values.length) {
      const s = stats(r.values)
      console.log(`  ${r.app}/${r.framework} ${r.platform} ${r.metric}${r.variant ? ` [${r.variant}]` : ''}: median ${s.median} ${r.unit} (p90 ${s.p90}, n=${s.n})`)
    }
  }

  raw(name: string) {
    return join(this.dir, 'raw', name)
  }
}
