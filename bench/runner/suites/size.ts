import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { releaseArtifact } from '../artifacts'
import { run } from '../exec'
import { label, type Platform, type Target } from '../manifest'
import type { RunContext, Row } from '../results'
import type { SuiteOpts } from './startup'

const dirSize = (p: string): number => {
  const s = statSync(p)
  if (!s.isDirectory()) return s.size
  return readdirSync(p).reduce((a, f) => a + dirSize(join(p, f)), 0)
}

/** APK entries grouped into categories, by compressed (download) and uncompressed (install) size. */
export function apkBreakdown(apk: string): Record<string, { compressed: number; uncompressed: number }> {
  const out = run(['unzip', '-v', apk], { quiet: true }).stdout
  const groups: Record<string, { compressed: number; uncompressed: number }> = {}
  for (const line of out.split('\n')) {
    // Length  Method  Size  Cmpr  Date  Time  CRC-32  Name
    const m = line.match(/^\s*(\d+)\s+\S+\s+(\d+)\s+\S+\s+\S+\s+\S+\s+[0-9a-f]{8}\s+(.+)$/)
    if (!m) continue
    const [, len, size, name] = m
    const cat = name!.startsWith('lib/') ? 'nativeLibs'
      : name!.endsWith('.dex') ? 'dex'
      : /^assets\/.*\.(bundle|hbc|js|jsbundle|plan|bin)$/.test(name!) || /^assets\/(main\.js|index\.android\.bundle)/.test(name!) ? 'jsOrPlan'
      : name!.startsWith('res/') || name === 'resources.arsc' ? 'resources'
      : name!.startsWith('assets/') ? 'otherAssets'
      : 'other'
    groups[cat] ??= { compressed: 0, uncompressed: 0 }
    groups[cat].compressed += Number(size)
    groups[cat].uncompressed += Number(len)
  }
  return groups
}

export function size(ctx: RunContext, platform: Platform, targets: Target[], o: SuiteOpts) {
  const rows: Omit<Row, 'stats'>[] = []
  for (const t of targets) {
    const base = { suite: 'size', app: t.app.name, framework: t.framework, platform, method: 'artifact' }
    if (platform === 'android') {
      const apk = releaseArtifact(t, 'android', { rebuild: o.rebuild })
      rows.push({ ...base, metric: 'apkBytes', unit: 'bytes', values: [statSync(apk).size], variant: 'arm64-v8a release' })
      // Whether `--compilation partial` has a baseline profile to apply (otherwise partial means JIT only).
      const prof = run(['unzip', '-l', apk, 'assets/dexopt/baseline.prof'], { quiet: true, allowFail: true }).stdout.match(/^\s*(\d+)\s.*baseline\.prof$/m)
      rows.push({ ...base, metric: 'baselineProfileBytes', unit: 'bytes', values: [prof ? Number(prof[1]) : 0], variant: 'assets/dexopt/baseline.prof' })
      for (const [cat, v] of Object.entries(apkBreakdown(apk))) {
        rows.push({ ...base, metric: `apk:${cat}:compressed`, unit: 'bytes', values: [v.compressed] })
        rows.push({ ...base, metric: `apk:${cat}:uncompressed`, unit: 'bytes', values: [v.uncompressed] })
      }
    } else {
      // Device (iphoneos) release build, unsigned: simulator builds are not representative of shipped size.
      let artifact = releaseArtifact(t, 'ios', { rebuild: o.rebuild, for: 'device' })
      const tmp = mkdtempSync(join(tmpdir(), 'bench-size-'))
      try {
        if (artifact.endsWith('.ipa')) {
          rows.push({ ...base, metric: 'ipaBytes', unit: 'bytes', values: [statSync(artifact).size], variant: 'device release (zip)' })
          run(['unzip', '-q', artifact, '-d', tmp], { quiet: true })
          const payload = join(tmp, 'Payload')
          artifact = join(payload, readdirSync(payload).find((f) => f.endsWith('.app'))!)
        } else {
          const ipa = join(tmp, 'app.ipa')
          run(['sh', '-c', `mkdir -p "${tmp}/Payload" && cp -R "${artifact}" "${tmp}/Payload/" && cd "${tmp}" && zip -qr -9 app.ipa Payload`], { quiet: true })
          rows.push({ ...base, metric: 'ipaBytes', unit: 'bytes', values: [statSync(ipa).size], variant: 'device release (zip)' })
        }
        rows.push({ ...base, metric: 'appBundleBytes', unit: 'bytes', values: [dirSize(artifact)], variant: 'device release (installed)' })
        const exe = join(artifact, basename(artifact, '.app'))
        try { rows.push({ ...base, metric: 'app:executable', unit: 'bytes', values: [statSync(exe).size] }) } catch {}
        try { rows.push({ ...base, metric: 'app:Frameworks', unit: 'bytes', values: [dirSize(join(artifact, 'Frameworks'))] }) } catch {}
        const js = readdirSync(artifact).filter((f) => /\.(jsbundle|hbc|js|plan)$/.test(f))
        if (js.length) rows.push({ ...base, metric: 'app:jsOrPlan', unit: 'bytes', values: [js.reduce((a, f) => a + dirSize(join(artifact, f)), 0)] })
      } finally {
        rmSync(tmp, { recursive: true, force: true })
      }
    }
    console.log(`  measured ${label(t)} ${platform}`)
  }
  ctx.add(rows)
}
