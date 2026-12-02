import { join } from 'node:path'
import { probe, run } from '../exec'

const json = (s: string | undefined) => { try { return s ? JSON.parse(s) : undefined } catch { return undefined } }

/** BENCH_SIMULATOR (udid or name), else the booted simulator, else the standard `bench-iphone` one. */
export function simulatorUdid(explicit?: string): string {
  const want = explicit ?? process.env.BENCH_SIMULATOR
  const list = json(probe(['xcrun', 'simctl', 'list', '-j', 'devices']))?.devices ?? {}
  const all: any[] = Object.values<any[]>(list).flat()
  const hit = want
    ? all.find((d) => d.udid === want || d.name === want)
    : all.find((d) => d.state === 'Booted') ?? all.find((d) => d.name === 'bench-iphone')
  if (!hit) throw new Error(`No iOS simulator${want ? ` matching "${want}"` : ' booted'}. Run: bun bench setup-devices`)
  if (hit.state !== 'Booted') {
    run(['xcrun', 'simctl', 'boot', hit.udid], { allowFail: true })
    run(['xcrun', 'simctl', 'bootstatus', hit.udid, '-b'], { quiet: true })
  }
  return hit.udid
}

export function install(udid: string, appPath: string) {
  run(['xcrun', 'simctl', 'install', udid, appPath])
}

export const HARNESS_DIR = join(import.meta.dir, '../../ios')
