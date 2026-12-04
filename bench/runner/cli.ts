#!/usr/bin/env bun
// bench/runner CLI. Run from the repo root: `bun bench <command> [options]` (see `bun bench help`).
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { releaseArtifact } from './artifacts'
import { setupAndroid, setupIOS } from './devices'
import { captureEnvironment, describeEnvironment, thermalState } from './env'
import { adapters } from './frameworks'
import { label, loadManifests, targets, validate, type Platform } from './manifest'
import { newApp } from './newapp'
import { androidSerial } from './platforms/android'
import { simulatorUdid } from './platforms/ios'
import { runLive } from './exec'
import { RunContext } from './results'
import { buildTime } from './suites/buildtime'
import { scenario } from './suites/scenario'
import { size } from './suites/size'
import { startup, type SuiteOpts } from './suites/startup'
import { verifyMarkers } from './suites/verify'
import { ensureVariant } from './variants'

const HELP = `bun bench <command> [options]

Commands
  list                     apps and framework implementations found in apps/*/bench.app.json
  validate                 check every manifest (and that fixtures are in sync)
  env                      print the environment that would be recorded
  setup-devices            create/boot the standard emulator (bench-pixel-api36) and simulator (bench-iphone)
  install                  install dependencies of every implementation
  build                    release-build every selected target (cached in build-artifacts/)
  startup                  cold/hot startup (TTID, TTFD), idle memory
  verify-markers           record 3 cold launches per target and check FullyDrawn against the screen (needs ffmpeg)
  scroll | stress | navigation | input
                           a UI scenario from the manifests: frame timing, peak memory, tap→marker latency
  size                     APK / IPA size with breakdown (iOS uses an unsigned device build)
  build-time               clean + incremental release build time
  all                      startup, every scenario, size, build-time
  new-app <name>           scaffold apps/<name>/ (manifest + spec) for a new benchmark app

Options
  -p, --platform ios|android|both   default: android
  -a, --app <a,b>                   apps (default: all)
  -f, --framework <a,b>             nitroui, exact, expo, or a variant key like exact-baked (default: all;
                                    a framework selects its variants too)
  -n, --iterations <n>              measured iterations per target (default 30; build-time caps at 5)
      --rounds <n>                  split iterations into rounds with rotated order (default 3)
      --warmups <n>                 discarded first iterations, am-start method (default 2)
      --method macro|shell          Android startup: Macrobenchmark (default) or am start -W
      --compilation partial|none|full  Android: Macrobenchmark CompilationMode (default partial = baseline profile if shipped)
      --run <id>                    append to an existing results/<id>/ (default: new run)
      --device <id>                 adb serial / simulator UDID or name (default: auto)
      --rebuild                     rebuild artifacts even if cached
`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    platform: { type: 'string', short: 'p', default: 'android' },
    app: { type: 'string', short: 'a' },
    framework: { type: 'string', short: 'f' },
    iterations: { type: 'string', short: 'n', default: '30' },
    rounds: { type: 'string', default: '3' },
    warmups: { type: 'string', default: '2' },
    method: { type: 'string', default: 'macro' },
    compilation: { type: 'string', default: 'partial' },
    run: { type: 'string' },
    device: { type: 'string' },
    rebuild: { type: 'boolean', default: false },
    start: { type: 'boolean', default: true },
    help: { type: 'boolean', short: 'h' },
  },
})

const [command = 'help', ...rest] = positionals
const list = (s?: string) => s?.split(',').map((x) => x.trim()).filter(Boolean)
const platforms: Platform[] = values.platform === 'both' ? ['android', 'ios'] : [values.platform as Platform]
const selected = () => {
  const ts = targets({ apps: list(values.app), frameworks: list(values.framework) })
  if (!ts.length) throw new Error('no targets match --app/--framework')
  return ts
}

function suiteOpts(platform: Platform, needsDevice = true): SuiteOpts {
  return {
    iterations: Number(values.iterations),
    rounds: Math.max(1, Number(values.rounds)),
    warmups: Number(values.warmups),
    rebuild: values.rebuild!,
    method: values.method,
    compilation: values.compilation,
    device: !needsDevice ? (values.device ?? '') : platform === 'android' ? androidSerial(values.device) : simulatorUdid(values.device),
  }
}

/** Shared prologue: environment recorded per platform, thermal state before/after. */
function withRun(fn: (ctx: RunContext, platform: Platform, o: SuiteOpts) => void, needsDevice = true) {
  const ctx = new RunContext(values.run)
  for (const platform of platforms) {
    const o = suiteOpts(platform, needsDevice)
    const device = o.device || undefined
    const env = captureEnvironment(platform === 'android' ? { androidSerial: device } : { iosUdid: device })
    ctx.writeEnv(env, platform)
    console.log(`\n${describeEnvironment(env)}\nResults: results/${ctx.id}\n`)
    fn(ctx, platform, o)
    console.log(`thermal state after ${platform}: ${thermalState() ?? 'n/a'}`)
  }
  console.log(`\nDone. Results in results/${ctx.id}/ — render with: bun report`)
}

const SCENARIOS = ['scroll', 'stress', 'navigation', 'input'] as const

try {
  if (values.help) command === 'help'
  switch (command) {
    case 'help':
      console.log(HELP)
      break
    case 'list':
      for (const m of loadManifests()) {
        console.log(`${m.name}: ${m.description}`)
        for (const [fw, impl] of Object.entries(m.frameworks)) console.log(`  ${fw.padEnd(12)} ${impl.path.padEnd(12)} ios ${impl.ios.bundleId}  android ${impl.android.package}${impl.variant ? `  (${impl.variant.label} variant of ${impl.variant.from})` : ''}`)
        console.log(`  scenarios: ${m.scenarios.join(', ')}`)
      }
      break
    case 'validate': {
      const errors = loadManifests().flatMap(validate)
      const fixtures = Bun.spawnSync(['bun', 'tools/sync-fixtures.ts', '--check'], { cwd: `${import.meta.dir}/../..`, stdout: 'inherit', stderr: 'inherit' })
      const variants = errors.length ? { exitCode: 0 } : Bun.spawnSync(['bun', 'tools/make-variants.ts', '--check'], { cwd: `${import.meta.dir}/../..`, stdout: 'inherit', stderr: 'inherit' })
      for (const e of errors) console.error(`✗ ${e}`)
      if (errors.length || fixtures.exitCode !== 0 || variants.exitCode !== 0) process.exit(1)
      console.log(`✓ ${loadManifests().length} manifests valid`)
      break
    }
    case 'env':
      for (const p of platforms) {
        let device: string | undefined
        try { device = p === 'android' ? androidSerial(values.device) : simulatorUdid(values.device) } catch (e) { console.warn(String(e)) }
        const env = captureEnvironment(p === 'android' ? { androidSerial: device } : { iosUdid: device })
        console.log(describeEnvironment(env))
        console.log(JSON.stringify(env, null, 2))
      }
      break
    case 'setup-devices':
      for (const p of platforms) p === 'android' ? setupAndroid({ start: values.start! }) : setupIOS()
      break
    case 'install': {
      // An app whose data is generated (apps/heavy-list/prepare.sh) prepares it before its implementations install.
      for (const app of new Set(selected().map((t) => t.app))) {
        const prepare = join(app.dir, 'prepare.sh')
        if (existsSync(prepare)) { console.log(`\n▶ ${app.name}: prepare.sh`); runLive([prepare], { cwd: app.dir }) }
      }
      for (const t of selected()) {
        console.log(`\n▶ ${label(t)}`)
        if (t.impl.variant) ensureVariant(t)
        else adapters[t.framework].install(t)
      }
      break
    }
    case 'build':
      for (const p of platforms) for (const t of selected()) console.log(`✓ ${label(t)} ${p}: ${releaseArtifact(t, p, { rebuild: values.rebuild })}`)
      break
    case 'startup':
      withRun((ctx, p, o) => startup(ctx, p, selected(), o))
      break
    case 'verify-markers':
      withRun((ctx, p, o) => verifyMarkers(ctx, p, selected(), o))
      break
    case 'scroll': case 'stress': case 'navigation': case 'input':
      withRun((ctx, p, o) => scenario(ctx, p, selected(), command, o))
      break
    case 'size':
      withRun((ctx, p, o) => size(ctx, p, selected(), o), false)
      break
    case 'build-time':
      withRun((ctx, p, o) => buildTime(ctx, p, selected(), o), false)
      break
    case 'all':
      withRun((ctx, p, o) => {
        startup(ctx, p, selected(), o)
        for (const s of SCENARIOS) scenario(ctx, p, selected(), s, o)
        size(ctx, p, selected(), o)
        buildTime(ctx, p, selected(), o)
      })
      break
    case 'new-app':
      if (!rest[0]) throw new Error('usage: bun bench new-app <name>')
      newApp(rest[0])
      break
    default:
      console.error(`unknown command "${command}"\n`)
      console.log(HELP)
      process.exit(1)
  }
} catch (e) {
  console.error(`\n✗ ${e instanceof Error ? e.message : e}`)
  process.exit(1)
}
