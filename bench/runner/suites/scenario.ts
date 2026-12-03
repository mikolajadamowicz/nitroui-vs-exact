import { releaseArtifact } from '../artifacts'
import { runMacrobenchmark } from '../harness-android'
import { runXCTest } from '../harness-ios'
import { label, type Platform, type Target } from '../manifest'
import * as android from '../platforms/android'
import * as ios from '../platforms/ios'
import type { RunContext, Row } from '../results'
import type { SuiteOpts } from './startup'

/** Runs a UI scenario (scroll, stress, navigation, input) for every target that declares it. */
export function scenario(ctx: RunContext, platform: Platform, all: Target[], name: string, o: SuiteOpts) {
  const targets = all.filter((t) => t.app.scenarios.includes(name as any) && t.app.scenarioSteps?.[name]?.length)
  if (!targets.length) return console.log(`(no app declares scenario "${name}")`)
  const rows: Omit<Row, 'stats'>[] = []
  for (const t of targets) {
    console.log(`\n▶ ${name}: ${label(t)} ${platform}`)
    if (platform === 'android' && t.impl.android.uiUnsupported) {
      console.log(`  skipped: ${t.impl.android.uiUnsupported}`)
      continue
    }
    const artifact = releaseArtifact(t, platform, { rebuild: o.rebuild })
    const base = { suite: name, app: t.app.name, framework: t.framework, platform, variant: name }
    if (platform === 'android') {
      android.install(o.device, artifact)
      android.compileSpeedProfile(o.device, t.impl.android.package)
      for (const res of runMacrobenchmark(t, { serial: o.device, testClass: 'ScenarioBenchmark', scenario: name, iterations: o.iterations, compilation: o.compilation, rawDir: ctx.raw(`${name}-android-${t.app.name}-${t.framework}`) })) {
        for (const [k, v] of Object.entries(res.metrics)) rows.push({ ...base, metric: k, unit: /Kb$/.test(k) ? 'kB' : /Count/.test(k) ? 'count' : 'ms', values: v, method: `macrobenchmark(${o.compilation ?? 'partial'})` })
        for (const [k, v] of Object.entries(res.latency)) rows.push({ ...base, metric: `latency:${k}`, unit: 'ms', values: v, method: 'uiautomator+marker' })
      }
    } else {
      ios.install(o.device, artifact)
      const { metrics, samples } = runXCTest(t, { udid: o.device, tests: ['ScenarioTests/testScenario'], iterations: o.iterations, scenario: name, rawFile: ctx.raw(`${name}-ios-${t.app.name}-${t.framework}.log`) })
      for (const m of metrics) rows.push({ ...base, metric: m.metric, unit: (m.unit as Row['unit']) ?? 'ms', values: m.values, method: 'xctest' })
      const byLabel = new Map<string, number[]>()
      for (const s of samples) byLabel.set(s.label, [...(byLabel.get(s.label) ?? []), s.ms])
      for (const [k, v] of byLabel) rows.push({ ...base, metric: `latency:${k}`, unit: 'ms', values: v, method: 'xcuitest+marker' })
    }
  }
  ctx.add(rows)
}
