import { releaseArtifact } from '../artifacts'
import { runMacrobenchmark } from '../harness-android'
import { runXCTest } from '../harness-ios'
import { label, type Platform, type Target } from '../manifest'
import * as android from '../platforms/android'
import * as ios from '../platforms/ios'
import type { RunContext, Row } from '../results'
import { thermalState } from '../env'
import { dropWarmups, MIN_RANKED_N } from '../stats'

export type SuiteOpts = { iterations: number; rounds: number; warmups: number; rebuild: boolean; device: string; method?: string; compilation?: string }

/** Rotates the order each round so slow drift (thermals, background work) is spread over all targets. */
export function rounds<T>(items: T[], n: number): T[][] {
  return Array.from({ length: n }, (_, r) => items.map((_, i) => items[(i + r) % items.length]!))
}

export function startup(ctx: RunContext, platform: Platform, targets: Target[], o: SuiteOpts) {
  const perRound = Math.max(1, Math.ceil(o.iterations / o.rounds))
  for (const t of targets) {
    const artifact = releaseArtifact(t, platform, { rebuild: o.rebuild })
    platform === 'android' ? android.install(o.device, artifact) : ios.install(o.device, artifact)
    // Macrobenchmark compiles each target itself (--compilation); the am-start method gets what a Play install would.
    if (platform === 'android' && o.method === 'shell') android.compileSpeedProfile(o.device, t.impl.android.package)
  }
  const acc = new Map<string, Omit<Row, 'stats'>>()
  const push = (t: Target, metric: string, unit: Row['unit'], values: number[], method: string, variant?: string) => {
    const key = `${label(t)}|${metric}|${variant}|${method}`
    const row = acc.get(key) ?? { suite: 'startup', app: t.app.name, framework: t.framework, platform, metric, unit, values: [], method, variant }
    row.values.push(...values)
    acc.set(key, row)
  }

  const thermalAtStart = thermalState()
  for (const [r, order] of rounds(targets, o.rounds).entries()) {
    const thermal = thermalState()
    console.log(`\n=== startup round ${r + 1}/${o.rounds} (${perRound} iterations each)${thermal ? `, thermal: ${thermal}` : ''} ===`)
    if (thermal !== thermalAtStart) {
      console.warn(`! thermal state changed since the run started (${thermalAtStart} → ${thermal}); round ${r + 1} is marked in env.json`)
      ctx.noteThermal(platform, r + 1, thermal)
    }
    for (const t of order) {
      console.log(`\n▶ ${label(t)} ${platform}`)
      if (platform === 'android' && o.method === 'shell') {
        // `am start -W` method (as Exact's bench/cold-start): no harness needed, cold only.
        const ttid: number[] = [], ttfd: number[] = []
        for (let i = 0; i < perRound + (r === 0 ? o.warmups : 0); i++) {
          const s = android.shellColdStart(o.device, t.impl.android.package, t.impl.android.activity, t.app.fullyDrawnMarker ? 15_000 : 0)
          if (s.ttid !== undefined) ttid.push(s.ttid)
          if (s.ttfd !== undefined) ttfd.push(s.ttfd)
        }
        const w = r === 0 ? o.warmups : 0
        push(t, 'ttid', 'ms', dropWarmups(ttid, w), 'am-start', 'cold')
        push(t, 'ttfd', 'ms', dropWarmups(ttfd, w), 'am-start', 'cold')
        const mem = android.memInfo(o.device, t.impl.android.package)
        if (mem.pssKB) push(t, 'pssAfterStart', 'kB', [mem.pssKB], 'dumpsys', 'cold')
      } else if (platform === 'android') {
        for (const res of runMacrobenchmark(t, { serial: o.device, testClass: 'StartupBenchmark', iterations: perRound, compilation: o.compilation, rawDir: ctx.raw(`startup-android-${t.app.name}-${t.framework}-r${r}`) })) {
          const mode = res.name.replace('startup', '').toLowerCase()
          for (const [k, v] of Object.entries(res.metrics)) {
            const metric = k === 'timeToInitialDisplayMs' ? 'ttid' : k === 'timeToFullDisplayMs' ? 'ttfd' : k
            push(t, metric, /Kb$/.test(k) ? 'kB' : 'ms', v, `macrobenchmark(${o.compilation ?? 'partial'})`, mode)
          }
        }
      } else {
        const { metrics, samples } = runXCTest(t, {
          udid: o.device, iterations: perRound, rawFile: ctx.raw(`startup-ios-${t.app.name}-${t.framework}-r${r}.log`),
          tests: ['StartupTests/testLaunch', 'StartupTests/testLaunchResponsive', 'StartupTests/testFullyDrawn', 'StartupTests/testResume', 'StartupTests/testIdleMemory'],
        })
        for (const m of metrics) {
          const metric = m.test === 'testLaunch' ? 'ttid' : m.test === 'testLaunchResponsive' ? 'launchResponsive' : m.test === 'testResume' ? 'resume' : `${m.test.replace(/^test/, '')}:${m.metric}`
          push(t, metric, (m.unit as Row['unit']) ?? 'ms', m.values, 'xctest', m.test === 'testResume' ? 'hot' : 'launch')
        }
        // ttfd: process start → FullyDrawn on the app's clock. ttfdRunner: the runner's launch() → notification span,
        // which includes XCTest's launch handshake (a diagnostic, not a startup time).
        push(t, 'ttfd', 'ms', samples.filter((s) => s.label === 'ttfd').map((s) => s.ms), 'app-clock', 'launch')
        push(t, 'ttfdRunner', 'ms', samples.filter((s) => s.label === 'ttfdRunner').map((s) => s.ms), 'xctest+marker', 'launch')
      }
    }
  }
  // Iterations Macrobenchmark or XCTest dropped (a launch it could not read) would silently shrink a row: say so.
  const expected = perRound * o.rounds
  for (const row of acc.values()) {
    if (row.values.length < Math.min(expected, MIN_RANKED_N) && row.metric !== 'pssAfterStart') {
      console.warn(`! ${row.app}/${row.framework} ${platform} ${row.metric} [${row.variant}]: ${row.values.length} of ${expected} iterations recorded; the report will not rank it`)
    }
  }
  ctx.add([...acc.values()])
}
