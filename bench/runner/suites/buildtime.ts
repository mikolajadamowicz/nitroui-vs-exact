import { ensureVariant } from '../variants'
import { utimesSync } from 'node:fs'
import { adapters } from '../frameworks'
import { label, type Platform, type Target } from '../manifest'
import type { RunContext, Row } from '../results'

/**
 * Clean and incremental release build times. Clean = adapter.clean() then build (dependencies stay installed,
 * Gradle/CocoaPods/cargo caches stay warm: this is "rebuild the app", not "first build on a new machine").
 * Incremental = touch the entry source file, build again.
 */
export function buildTime(ctx: RunContext, platform: Platform, targets: Target[], o: { iterations: number }) {
  const rows: Omit<Row, 'stats'>[] = []
  const n = Math.max(1, Math.min(o.iterations, 5))
  for (const t of targets) {
    ensureVariant(t)
    const a = adapters[t.framework]
    const clean: number[] = [], incremental: number[] = []
    for (let i = 0; i < n; i++) {
      console.log(`\n▶ ${label(t)} ${platform}: clean build ${i + 1}/${n}`)
      a.clean(t, platform)
      let start = performance.now()
      a.build(t, platform, { kind: 'release', for: 'simulator' })
      clean.push(performance.now() - start)
      const now = new Date()
      utimesSync(a.entryFile(t), now, now)
      console.log(`\n▶ ${label(t)} ${platform}: incremental build ${i + 1}/${n}`)
      start = performance.now()
      a.build(t, platform, { kind: 'release', for: 'simulator' })
      incremental.push(performance.now() - start)
    }
    const base = { suite: 'build', app: t.app.name, framework: t.id, platform, unit: 'ms' as const, method: 'wall-clock', variant: 'release' }
    rows.push({ ...base, metric: 'cleanBuild', values: clean }, { ...base, metric: 'incrementalBuild', values: incremental })
  }
  ctx.add(rows)
}
