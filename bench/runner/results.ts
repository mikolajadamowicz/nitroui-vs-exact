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
}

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
    writeFileSync(path, JSON.stringify({ ...prev, ...env, ios: env.ios ?? prev.ios, android: env.android ?? prev.android, [`${platform}CapturedAt`]: env.capturedAt }, null, 2))
  }

  add(rows: Omit<Row, 'stats'>[]) {
    const path = join(this.dir, 'results.json')
    const prev: Row[] = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : []
    const next = [...prev, ...rows.filter((r) => r.values.length).map((r) => ({ ...r, stats: stats(r.values) }))]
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
