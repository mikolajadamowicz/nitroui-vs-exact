import { join } from 'node:path'
import { probe, run } from '../exec'

/** Picks the target device: ANDROID_SERIAL, else the first emulator, else the first device. */
export function androidSerial(explicit?: string): string {
  const s = explicit ?? process.env.ANDROID_SERIAL
  if (s) return s
  const out = probe(['adb', 'devices']) ?? ''
  const devices = out.split('\n').slice(1).map((l) => l.split('\t')).filter((p) => p[1] === 'device').map((p) => p[0]!)
  const pick = devices.find((d) => d.startsWith('emulator-')) ?? devices[0]
  if (!pick) throw new Error('No Android device/emulator. Start one (bun bench setup-devices) or set ANDROID_SERIAL.')
  return pick
}

export const adb = (serial: string, args: string[], opts: { quiet?: boolean; allowFail?: boolean } = { quiet: true }) =>
  run(['adb', '-s', serial, ...args], { quiet: opts.quiet ?? true, allowFail: opts.allowFail })

export function install(serial: string, apk: string) {
  adb(serial, ['install', '-r', '-d', apk], { quiet: false })
}

/** Ahead-of-time compile like a store install (Exact's cold-start bench does the same). */
export function compileSpeedProfile(serial: string, pkg: string) {
  adb(serial, ['shell', 'cmd', 'package', 'compile', '-f', '-m', 'speed-profile', pkg], { allowFail: true })
}

/**
 * One cold start via `am start -W` (process killed first). Returns TotalTime (launch → first frame) and,
 * when the app calls reportFullyDrawn, the "Fully drawn" delay from ActivityTaskManager's log.
 */
export function shellColdStart(serial: string, pkg: string, activity: string, waitFullyDrawnMs = 0): { ttid?: number; ttfd?: number } {
  adb(serial, ['shell', 'am', 'force-stop', pkg])
  adb(serial, ['shell', 'input', 'keyevent', 'KEYCODE_HOME'])
  adb(serial, ['logcat', '-c'], { allowFail: true })
  const out = adb(serial, ['shell', 'am', 'start-activity', '-W', '-S', '-n', `${pkg}/${activity}`]).stdout
  const ttid = Number(out.match(/TotalTime:\s*(\d+)/)?.[1])
  let ttfd: number | undefined
  const deadline = Date.now() + waitFullyDrawnMs
  while (waitFullyDrawnMs > 0 && Date.now() < deadline) {
    const log = adb(serial, ['logcat', '-d', '-s', 'ActivityTaskManager:I', 'ActivityManager:I'], { allowFail: true }).stdout
    const m = log.match(new RegExp(`Fully drawn ${pkg.replace(/\./g, '\\.')}/\\S+: \\+(?:(\\d+)s)?(\\d+)ms`))
    if (m) { ttfd = Number(m[1] ?? 0) * 1000 + Number(m[2]); break }
    Bun.sleepSync(100)
  }
  return { ttid: Number.isFinite(ttid) ? ttid : undefined, ttfd }
}

/** PSS / RSS in KB from `dumpsys meminfo <pkg>` (TOTAL row). */
export function memInfo(serial: string, pkg: string): { pssKB?: number; rssKB?: number } {
  const out = adb(serial, ['shell', 'dumpsys', 'meminfo', pkg], { allowFail: true }).stdout
  const pss = out.match(/TOTAL PSS:\s+(\d+)/)?.[1] ?? out.match(/^\s*TOTAL\s+(\d+)/m)?.[1]
  const rss = out.match(/TOTAL RSS:\s+(\d+)/)?.[1]
  return { pssKB: pss ? Number(pss) : undefined, rssKB: rss ? Number(rss) : undefined }
}

export const HARNESS_DIR = join(import.meta.dir, '../../android')
