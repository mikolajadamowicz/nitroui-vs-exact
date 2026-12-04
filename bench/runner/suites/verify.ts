// verify-markers: checks each app's FullyDrawn marker against what the screen showed, from a screen recording.
// Not a headline metric. It answers "does the marker fire when the content is actually on screen?" for every
// target, so a marker that fires early (a cheat) or late (a penalty) is caught. See docs/METHODOLOGY.md.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { releaseArtifact } from '../artifacts'
import { run, which } from '../exec'
import { label, type Platform, type Target } from '../manifest'
import * as android from '../platforms/android'
import * as ios from '../platforms/ios'
import type { RunContext, Row } from '../results'
import { FRAME_MS } from '../stats'
import type { SuiteOpts } from './startup'

const RUNS = 3
/** Frames are compared at this size, in grey: enough to see rows appear, blind to compression noise. */
const W = 54
const H = 96
/** Mean absolute difference (0–255) above which two frames count as different. */
const THRESHOLD = 3
const SETTLE_MS = 4000

export type Visual = {
  /** Video time of the first frame that differs from the home screen (the launch becoming visible). */
  firstChange: number
  /** Video time of the first frame from which every later frame matches the settled screen. */
  visualComplete: number
  times: number[]
}

/** Finds the launch and the settled picture in a recording (pure, for tests). */
export function analyse(frames: Uint8Array[], times: number[], threshold = THRESHOLD): Visual | undefined {
  if (frames.length < 3) return undefined
  const diff = (a: Uint8Array, b: Uint8Array) => {
    let s = 0
    for (let i = 0; i < a.length; i++) s += Math.abs(a[i]! - b[i]!)
    return s / a.length
  }
  const home = frames[0]!
  const settled = frames[frames.length - 1]!
  const first = frames.findIndex((f) => diff(f, home) > threshold)
  if (first < 0) return undefined
  let complete = frames.length - 1
  while (complete > first && diff(frames[complete - 1]!, settled) <= threshold) complete--
  return { firstChange: times[first]!, visualComplete: times[complete]!, times }
}

function decode(video: string): { frames: Uint8Array[]; times: number[] } {
  const probe = run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', video], { quiet: true }).stdout
  const times = probe.split('\n').map((l) => Number(l.trim().replace(/,$/, ''))).filter(Number.isFinite).map((s) => s * 1000)
  // passthrough keeps one output frame per decoded frame, so frames line up with times (screenrecord is variable-rate).
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', video, '-fps_mode', 'passthrough', '-vf', `scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }).stdout
  const size = W * H
  const frames = Array.from({ length: Math.floor(raw.length / size) }, (_, i) => new Uint8Array(raw.subarray(i * size, (i + 1) * size)))
  const n = Math.min(frames.length, times.length)
  return { frames: frames.slice(0, n), times: times.slice(0, n) }
}

/** A strip of frames around [atMs] (video time) for a person to look at; the marker frame is the middle one. */
function contactSheet(video: string, atMs: number, out: string) {
  const from = Math.max(0, atMs - 6 * FRAME_MS) / 1000
  const to = (atMs + 6 * FRAME_MS) / 1000
  run(['ffmpeg', '-v', 'error', '-y', '-i', video, '-fps_mode', 'passthrough',
    '-vf', `select='between(t,${from.toFixed(3)},${to.toFixed(3)})',scale=180:-1,drawtext=text='%{pts\\:hms}':x=4:y=4:fontsize=14:fontcolor=red,tile=8x1`,
    '-frames:v', '1', out], { quiet: true, allowFail: true })
}

const sleep = (ms: number) => Bun.sleepSync(ms)

/** ms since process start of the first marker line after a launch, from the app's own log line. */
function markerAndroid(serial: string, name: string): number | undefined {
  const out = run(['adb', '-s', serial, 'logcat', '-d', '-s', 'BenchMark:I', '-v', 'raw'], { quiet: true, allowFail: true }).stdout
  const m = out.match(new RegExp(`BENCH_MARK ${name} ([\\d.]+)`))
  return m ? Number(m[1]) : undefined
}

function markerIOS(udid: string, name: string): number | undefined {
  const out = run(['xcrun', 'simctl', 'spawn', udid, 'log', 'show', '--last', '30s', '--style', 'compact',
    '--predicate', 'subsystem == "com.bench.marker"'], { quiet: true, allowFail: true }).stdout
  const all = [...out.matchAll(new RegExp(`BENCH_MARK ${name} ([\\d.]+)`, 'g'))]
  return all.length ? Number(all[all.length - 1]![1]) : undefined
}

function recordAndroid(t: Target, serial: string, video: string) {
  const adb = (...a: string[]) => run(['adb', '-s', serial, ...a], { quiet: true, allowFail: true })
  const pkg = t.impl.android.package
  adb('shell', 'am', 'force-stop', pkg)
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME')
  sleep(1000)
  adb('logcat', '-c')
  const remote = '/sdcard/bench-verify.mp4'
  const rec = spawn('adb', ['-s', serial, 'shell', 'screenrecord', '--bit-rate', '8000000', '--time-limit', String(Math.ceil(SETTLE_MS / 1000) + 2), remote])
  sleep(1500) // screenrecord needs a moment before it captures; the home screen is the reference frame
  adb('shell', 'am', 'start', '-n', `${pkg}/${t.impl.android.activity}`)
  sleep(SETTLE_MS)
  spawnSync('sh', ['-c', `while kill -0 ${rec.pid} 2>/dev/null; do sleep 0.2; done`])
  sleep(500)
  adb('pull', remote, video)
}

function recordIOS(t: Target, udid: string, video: string) {
  run(['xcrun', 'simctl', 'terminate', udid, t.impl.ios.bundleId], { quiet: true, allowFail: true })
  sleep(1000)
  const rec = spawn('xcrun', ['simctl', 'io', udid, 'recordVideo', '--codec', 'h264', '--force', video])
  sleep(1500)
  run(['xcrun', 'simctl', 'launch', udid, t.impl.ios.bundleId], { quiet: true })
  sleep(SETTLE_MS)
  rec.kill('SIGINT') // recordVideo finalises the file on SIGINT
  spawnSync('sh', ['-c', `while kill -0 ${rec.pid} 2>/dev/null; do sleep 0.2; done`])
}

/** Android launch and window animations hide when content appears; they are off while recording. */
function withoutAnimations<T>(serial: string, fn: () => T): T {
  const keys = ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']
  const get = (k: string) => run(['adb', '-s', serial, 'shell', 'settings', 'get', 'global', k], { quiet: true, allowFail: true }).stdout.trim() || '1'
  const before = keys.map(get)
  for (const k of keys) run(['adb', '-s', serial, 'shell', 'settings', 'put', 'global', k, '0'], { quiet: true })
  try { return fn() } finally {
    keys.forEach((k, i) => run(['adb', '-s', serial, 'shell', 'settings', 'put', 'global', k, before[i] === 'null' ? '1' : before[i]!], { quiet: true, allowFail: true }))
  }
}

export function verifyMarkers(ctx: RunContext, platform: Platform, targets: Target[], o: SuiteOpts) {
  for (const tool of ['ffmpeg', 'ffprobe']) if (!which(tool)) throw new Error(`verify-markers needs ${tool}: brew install ffmpeg`)
  const runs = Math.min(RUNS, Math.max(1, o.iterations))
  const rows: Omit<Row, 'stats'>[] = []
  const go = () => {
    for (const t of targets) {
      const marker = t.app.fullyDrawnMarker
      if (!marker) { console.log(`- ${label(t)}: no fullyDrawnMarker, skipped`); continue }
      const artifact = releaseArtifact(t, platform, { rebuild: o.rebuild })
      platform === 'android' ? android.install(o.device, artifact) : ios.install(o.device, artifact)
      const visual: number[] = [], delta: number[] = []
      const dir = ctx.raw(`verify-${platform}-${t.app.name}-${t.id}`)
      mkdirSync(dir, { recursive: true })
      for (let i = 0; i < runs; i++) {
        const video = join(dir, `launch-${i + 1}.mp4`)
        platform === 'android' ? recordAndroid(t, o.device, video) : recordIOS(t, o.device, video)
        const markerMs = platform === 'android' ? markerAndroid(o.device, marker) : markerIOS(o.device, marker)
        if (!existsSync(video) || markerMs === undefined) { console.warn(`! ${label(t)} run ${i + 1}: ${!existsSync(video) ? 'no recording' : `no ${marker} log line`}`); continue }
        const { frames, times } = decode(video)
        const v = analyse(frames, times)
        if (!v) { console.warn(`! ${label(t)} run ${i + 1}: could not find the launch in the recording`); continue }
        const visualMs = v.visualComplete - v.firstChange
        visual.push(visualMs)
        delta.push(markerMs - visualMs)
        contactSheet(video, v.firstChange + markerMs, join(dir, `launch-${i + 1}-at-marker.png`))
        const verdict = markerMs - visualMs < -2 * FRAME_MS ? 'MARKER EARLY' : markerMs - visualMs > 3 * FRAME_MS ? 'marker late' : 'ok'
        console.log(`  ${label(t)} run ${i + 1}: visually complete ${visualMs.toFixed(0)} ms, ${marker} ${markerMs.toFixed(0)} ms → ${verdict}`)
      }
      const base = { suite: 'verify', app: t.app.name, framework: t.id, platform, unit: 'ms' as const, method: platform === 'android' ? 'screenrecord (animations off)' : 'simctl recordVideo', variant: 'cold' }
      rows.push({ ...base, metric: 'visualComplete', values: visual }, { ...base, metric: 'markerMinusVisual', values: delta })
    }
  }
  platform === 'android' ? withoutAnimations(o.device, go) : go()
  ctx.add(rows)
}
