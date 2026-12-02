import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { run, runLive, which } from './exec'
import { encodeSteps, type Target } from './manifest'
import { HARNESS_DIR } from './platforms/ios'

export type XCMetric = { test: string; metric: string; unit: string; values: number[] }
export type XCSample = { test: string; label: string; ms: number }

/** Generates the harness Xcode project from project.yml (requires XcodeGen). */
export function ensureProject() {
  if (existsSync(join(HARNESS_DIR, 'BenchHarness.xcodeproj'))) return
  if (!which('xcodegen')) throw new Error('XcodeGen is required for the iOS harness: brew install xcodegen')
  run(['xcodegen', 'generate'], { cwd: HARNESS_DIR })
}

/** Runs XCUITest test(s) against [t]'s installed app; parses XCTest perf lines and BENCH_SAMPLE lines. */
export function runXCTest(t: Target, opts: { udid: string; tests: string[]; iterations: number; scenario?: string; rawFile: string }) {
  ensureProject()
  const env: Record<string, string> = {
    TEST_RUNNER_BENCH_BUNDLE_ID: t.impl.ios.bundleId,
    TEST_RUNNER_BENCH_ITERATIONS: String(opts.iterations),
    TEST_RUNNER_BENCH_READY_STEPS: encodeSteps(t.app.scenarioSteps?.startup),
    TEST_RUNNER_BENCH_FULLY_DRAWN_MARKER: t.app.fullyDrawnMarker ?? '',
    TEST_RUNNER_BENCH_SCENARIO: opts.scenario ?? '',
    TEST_RUNNER_BENCH_STEPS: encodeSteps(opts.scenario ? t.app.scenarioSteps?.[opts.scenario] : []),
  }
  const r = runLive(['xcodebuild', 'test', '-project', 'BenchHarness.xcodeproj', '-scheme', 'BenchUITests',
    '-destination', `id=${opts.udid}`, '-derivedDataPath', 'DerivedData',
    ...opts.tests.map((x) => `-only-testing:BenchUITests/${x}`)], { cwd: HARNESS_DIR, env, allowFail: true })
  writeFileSync(opts.rawFile, r.output)
  const metrics = parseMetrics(r.output)
  const samples = parseSamples(r.output)
  if (r.code !== 0 && !metrics.length && !samples.length) throw new Error(`xcodebuild test failed; log: ${opts.rawFile}`)
  return { metrics, samples, ok: r.code === 0 }
}

/** `Test Case '-[BenchUITests.StartupTests testLaunch]' measured [Duration (AppLaunch), s] average: 0.512, relative standard deviation: 2.1%, values: [0.51, ...]` */
export function parseMetrics(log: string): XCMetric[] {
  const re = /Test Case '-\[\S+ (\w+)\]' measured \[(.+?), (\w+)\] average: [\d.]+, relative standard deviation: [\d.]+%, values: \[([^\]]*)\]/g
  const out: XCMetric[] = []
  for (const m of log.matchAll(re)) {
    let values = m[4]!.split(',').map((v) => Number(v.trim())).filter(Number.isFinite)
    let unit = m[3]!
    if (unit === 's') { values = values.map((v) => v * 1000); unit = 'ms' }
    out.push({ test: m[1]!, metric: m[2]!, unit, values })
  }
  return out
}

export function parseSamples(log: string): XCSample[] {
  return [...log.matchAll(/BENCH_SAMPLE (\{.*\})/g)].flatMap((m) => { try { return [JSON.parse(m[1]!)] } catch { return [] } })
}
