// `bun report` — renders results/*/ into report/out/REPORT.md, report/out/index.html and the README results section.
// Runs are grouped by environment fingerprint (host + virtual device + Xcode/emulator); different environments
// are never mixed in one table.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describeEnvironment, type Environment } from '../bench/runner/env'
import type { Row } from '../bench/runner/results'

const ROOT = resolve(import.meta.dir, '..')
const RESULTS = join(ROOT, 'results')
const OUT = join(ROOT, 'report/out')
const FRAMEWORKS = ['nitroui', 'exact', 'expo']
const NAMES: Record<string, string> = { nitroui: 'NitroUI', exact: 'Exact', expo: 'Expo (RN)' }

type Run = { id: string; env: Environment; rows: Row[] }

const runs: Run[] = existsSync(RESULTS)
  ? readdirSync(RESULTS).sort().flatMap((id) => {
      const dir = join(RESULTS, id)
      if (!existsSync(join(dir, 'results.json')) || !existsSync(join(dir, 'env.json'))) return []
      return [{ id, env: JSON.parse(readFileSync(join(dir, 'env.json'), 'utf8')), rows: JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8')) }]
    })
  : []

/** Headline metrics: [suite, metric, variant | undefined, title, lowerIsBetter]. */
const HEADLINE: [string, string, string | undefined, string][] = [
  ['startup', 'ttid', 'cold', 'Cold start → first frame (TTID)'],
  ['startup', 'ttfd', 'cold', 'Cold start → fully drawn (TTFD)'],
  ['startup', 'ttid', 'launch', 'Launch → first frame (TTID)'],
  ['startup', 'ttfd', 'launch', 'Launch → fully drawn (TTFD)'],
  ['startup', 'ttid', 'warm', 'Warm start (TTID)'],
  ['startup', 'ttid', 'hot', 'Hot start (TTID)'],
  ['startup', 'resume', 'hot', 'Resume from background'],
  ['startup', 'memoryRssAnonLastKb', 'cold', 'Memory after start (RSS anon)'],
  ['startup', 'pssAfterStart', 'cold', 'Memory after start (PSS)'],
  ['startup', 'IdleMemory:Memory Physical', 'launch', 'Memory after start (physical)'],
  ['scroll', 'frameDurationCpuMs', 'scroll', 'Scroll: frame CPU time'],
  ['scroll', 'frameOverrunMs', 'scroll', 'Scroll: frame overrun'],
  ['scroll', 'Scroll Deceleration Hitch Time Ratio', 'scroll', 'Scroll: hitch ratio'],
  ['scroll', 'memoryRssAnonMaxKb', 'scroll', 'Scroll: peak memory (RSS anon)'],
  ['stress', 'latency:stress-create-1k->StressDone', 'stress', 'Stress: create 1,000 rows'],
  ['stress', 'latency:stress-create-10k->StressDone', 'stress', 'Stress: create 10,000 rows'],
  ['stress', 'latency:stress-update->StressDone', 'stress', 'Stress: update every 10th'],
  ['stress', 'latency:stress-swap->StressDone', 'stress', 'Stress: swap rows'],
  ['stress', 'latency:stress-clear->StressDone', 'stress', 'Stress: clear'],
  ['navigation', 'latency:row-3->DetailShown', 'navigation', 'Push detail screen'],
  ['input', 'latency:type->form-preview', 'input', 'Type 43 chars → preview updated'],
  ['size', 'apkBytes', undefined, 'APK size (arm64, release)'],
  ['size', 'ipaBytes', undefined, 'IPA size (device, release, zipped)'],
  ['size', 'appBundleBytes', undefined, 'Installed .app size'],
  ['build', 'cleanBuild', 'release', 'Clean release build'],
  ['build', 'incrementalBuild', 'release', 'Incremental release build'],
]

const fmt = (v: number, unit: string) => {
  if (!Number.isFinite(v)) return '—'
  if (unit === 'bytes') return v >= 1e6 ? `${(v / 1e6).toFixed(2)} MB` : `${(v / 1e3).toFixed(1)} kB`
  if (unit === 'kB') return v >= 1024 ? `${(v / 1024).toFixed(1)} MB` : `${Math.round(v)} kB`
  if (unit === 'ms' && v >= 10_000) return `${(v / 1000).toFixed(1)} s`
  return `${Math.round(v * 10) / 10} ${unit}`
}

type Cell = { median: number; p90: number; n: number; unit: string }
function table(rows: Row[], app: string, platform: string) {
  const lines: { title: string; cells: Record<string, Cell | undefined>; method: string }[] = []
  for (const [suite, metric, variant, title] of HEADLINE) {
    const cells: Record<string, Cell | undefined> = {}
    let method = ''
    for (const fw of FRAMEWORKS) {
      // Latest row wins when a run was appended to.
      const r = rows.filter((r) => r.app === app && r.platform === platform && r.framework === fw && r.suite === suite && r.metric === metric && (variant === undefined || r.variant === variant)).pop()
      if (r) { cells[fw] = { median: r.stats.median, p90: r.stats.p90, n: r.stats.n, unit: r.unit }; method = r.method }
    }
    if (Object.keys(cells).length) lines.push({ title, cells, method })
  }
  return lines
}

function mdTable(rows: Row[], app: string, platform: string) {
  const lines = table(rows, app, platform)
  if (!lines.length) return ''
  const head = `| ${app} · ${platform} | ${FRAMEWORKS.map((f) => NAMES[f]).join(' | ')} | method |\n|---|${FRAMEWORKS.map(() => '---:').join('|')}|---|`
  const body = lines.map(({ title, cells, method }) => {
    const best = Math.min(...Object.values(cells).map((c) => c?.median ?? Infinity))
    const td = FRAMEWORKS.map((f) => {
      const c = cells[f]
      if (!c) return '—'
      const v = `${fmt(c.median, c.unit)}${c.n > 1 ? ` <sub>p90 ${fmt(c.p90, c.unit)}</sub>` : ''}`
      return c.median === best && Object.keys(cells).length > 1 ? `**${v}**` : v
    })
    return `| ${title} | ${td.join(' | ')} | ${method} |`
  })
  return [head, ...body].join('\n')
}

function groups() {
  const byFp = new Map<string, Run[]>()
  for (const r of runs) byFp.set(r.env.fingerprint, [...(byFp.get(r.env.fingerprint) ?? []), r])
  return [...byFp.entries()].sort((a, b) => b[1].at(-1)!.id.localeCompare(a[1].at(-1)!.id))
}

/** Merge rows of all runs in one environment; later runs override earlier ones per (app, fw, platform, suite, metric, variant). */
function merged(group: Run[]): Row[] {
  const m = new Map<string, Row>()
  for (const run of group) for (const r of run.rows) m.set([r.app, r.framework, r.platform, r.suite, r.metric, r.variant, r.method].join('|'), r)
  return [...m.values()]
}

function markdown(): string {
  if (!runs.length) return '_No results yet. Run `bun bench startup -p both` on a Mac, then `bun report`._\n'
  const out: string[] = []
  for (const [fp, group] of groups()) {
    const rows = merged(group)
    out.push(`### Environment \`${fp}\``, '', '```', describeEnvironment(group.at(-1)!.env), '```', '', `Runs: ${group.map((g) => `\`${g.id}\``).join(', ')}`, '')
    out.push('> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures.', '')
    const apps = [...new Set(rows.map((r) => r.app))].sort()
    for (const platform of ['android', 'ios']) for (const app of apps) {
      const t = mdTable(rows, app, platform)
      if (t) out.push(t, '')
    }
  }
  return out.join('\n')
}

function html(md: string): string {
  // Bar charts (inline SVG) for every headline metric, per environment/app/platform.
  const charts: string[] = []
  for (const [fp, group] of groups()) {
    const rows = merged(group)
    const env = group.at(-1)!.env
    charts.push(`<section><h2>Environment <code>${fp}</code></h2><pre>${escape(describeEnvironment(env))}</pre>`)
    const apps = [...new Set(rows.map((r) => r.app))].sort()
    for (const platform of ['android', 'ios']) for (const app of apps) {
      const lines = table(rows, app, platform)
      if (!lines.length) continue
      charts.push(`<h3>${app} · ${platform}</h3><div class="grid">`)
      for (const { title, cells } of lines) {
        const max = Math.max(...Object.values(cells).map((c) => c?.p90 ?? c?.median ?? 0), 1e-9)
        const bars = FRAMEWORKS.map((f, i) => {
          const c = cells[f]
          if (!c) return ''
          const w = (c.median / max) * 220
          const p = (c.p90 / max) * 220
          const y = 8 + i * 26
          return `<text x="0" y="${y + 13}" class="l">${NAMES[f]}</text><rect x="80" y="${y}" width="${w}" height="18" class="b ${f}"/>`
            + (c.n > 1 ? `<line x1="${80 + p}" x2="${80 + p}" y1="${y}" y2="${y + 18}" class="p"/>` : '')
            + `<text x="${84 + Math.max(w, p)}" y="${y + 13}" class="v">${fmt(c.median, c.unit)}</text>`
        }).join('')
        charts.push(`<figure><figcaption>${escape(title)}</figcaption><svg viewBox="0 0 380 90" role="img">${bars}</svg></figure>`)
      }
      charts.push('</div>')
    }
    charts.push('</section>')
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NitroUI vs Exact vs Expo</title><style>
:root{--bg:#fff;--fg:#1d1d1f;--muted:#6e6e73;--card:#f5f5f7;--nitroui:#5b5bd6;--exact:#0a84ff;--expo:#30a46c}
@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#f2f2f7;--muted:#a1a1a6;--card:#1c1c1e}}
body{background:var(--bg);color:var(--fg);font:15px/1.5 -apple-system,system-ui,sans-serif;margin:0 auto;max-width:1100px;padding:24px 16px}
pre{background:var(--card);padding:12px;border-radius:8px;white-space:pre-wrap;font-size:12px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
figure{background:var(--card);border-radius:10px;margin:0;padding:10px 12px}figcaption{font-weight:600;font-size:13px;margin-bottom:4px}
svg{width:100%;height:auto}.l,.v{fill:var(--fg);font-size:11px}.v{fill:var(--muted)}
.b.nitroui{fill:var(--nitroui)}.b.exact{fill:var(--exact)}.b.expo{fill:var(--expo)}.p{stroke:var(--fg);stroke-width:1.5;opacity:.6}
small{color:var(--muted)}</style></head><body>
<h1>NitroUI vs Exact vs Expo</h1><p><small>Bars: median; tick: p90. Lower is better. Generated ${new Date().toISOString()} by <code>bun report</code>.</small></p>
${charts.join('\n') || `<p>${escape(md)}</p>`}
</body></html>`
}

const escape = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

mkdirSync(OUT, { recursive: true })
const md = markdown()
writeFileSync(join(OUT, 'REPORT.md'), `# Benchmark report\n\n${md}`)
writeFileSync(join(OUT, 'index.html'), html(md))
const readme = join(ROOT, 'README.md')
const text = readFileSync(readme, 'utf8')
const start = '<!-- results:start -->', end = '<!-- results:end -->'
if (text.includes(start) && text.includes(end)) {
  writeFileSync(readme, text.slice(0, text.indexOf(start) + start.length) + '\n' + md + '\n' + text.slice(text.indexOf(end)))
}
console.log(`report: ${runs.length} run(s) → report/out/REPORT.md, report/out/index.html${text.includes(start) ? ', README.md' : ''}`)
