import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { runLive } from './exec'
import { encodeSteps, type Target } from './manifest'
import { HARNESS_DIR } from './platforms/android'

export type MacroResult = { name: string; metrics: Record<string, number[]>; latency: Record<string, number[]> }

/**
 * Runs one Macrobenchmark test class against [t]'s installed app and returns per-test metrics.
 * Raw JSON is copied to [rawDir].
 */
export function runMacrobenchmark(t: Target, opts: {
  serial: string; testClass: 'StartupBenchmark' | 'ScenarioBenchmark'; iterations: number; scenario?: string; rawDir: string; compilation?: string
}): MacroResult[] {
  const out = join(HARNESS_DIR, 'macrobenchmark/build/outputs/connected_android_test_additional_output')
  // An empty value (hello has no marker or ready steps) breaks `am instrument`'s argument parsing ("Invalid userId"),
  // so leave it out; Args.kt treats a missing argument as empty.
  const arg = (k: string, v: string) => (v ? [`-Pandroid.testInstrumentationRunnerArguments.${k}=${v}`] : [])
  const cmd = ['./gradlew', ':macrobenchmark:connectedBenchmarkAndroidTest', '--console=plain',
    arg('class', `com.bench.macro.${opts.testClass}`),
    arg('targetPackage', t.impl.android.package),
    arg('iterations', String(opts.iterations)),
    arg('readySteps', encodeSteps(t.app.scenarioSteps?.startup)),
    arg('fullyDrawnMarker', t.app.fullyDrawnMarker ?? ''),
    arg('compilation', opts.compilation ?? 'partial'),
    ...(opts.scenario ? [arg('scenario', opts.scenario), arg('steps', encodeSteps(t.app.scenarioSteps?.[opts.scenario]))] : []),
  ].flat()
  // On the emulator Macrobenchmark now and then finds no launch in a trace ("Unable to read any metrics") and fails
  // the whole class. A failed attempt yields no numbers, so one retry does not bias what is kept.
  for (let attempt = 1; ; attempt++) {
    rmSync(out, { recursive: true, force: true })
    const { code } = runLive(cmd, { cwd: HARNESS_DIR, env: { ANDROID_SERIAL: opts.serial }, allowFail: attempt < 2 })
    if (code === 0) break
    console.log(`! ${opts.testClass} failed for ${t.impl.android.package}; retrying once`)
  }

  const files = existsSync(out) ? walk(out) : []
  mkdirSync(opts.rawDir, { recursive: true })
  for (const f of files) cpSync(f, join(opts.rawDir, f.split('/').pop()!))
  const results: MacroResult[] = []
  const latency: Record<string, number[]> = {}
  for (const f of files.filter((f) => f.endsWith('-latency.json'))) Object.assign(latency, JSON.parse(readFileSync(f, 'utf8')))
  for (const f of files.filter((f) => f.endsWith('benchmarkData.json'))) {
    const data = JSON.parse(readFileSync(f, 'utf8'))
    for (const b of data.benchmarks ?? []) {
      const metrics: Record<string, number[]> = {}
      for (const [k, v] of Object.entries<any>(b.metrics ?? {})) metrics[k] = v.runs ?? []
      // Sampled metrics (frame timings): one array per iteration; flatten to all frames.
      for (const [k, v] of Object.entries<any>(b.sampledMetrics ?? {})) metrics[k] = (v.runs ?? []).flat()
      results.push({ name: b.name, metrics, latency })
    }
  }
  if (!results.length) throw new Error(`no Macrobenchmark results in ${out}`)
  return results
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
}
