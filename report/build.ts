// `bun report` — renders results/*/ into report/out/REPORT.md, report/out/index.html and the README results section.
// Runs are grouped by environment fingerprint (host + virtual device + Xcode/emulator); different environments
// are never mixed in one table.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describeEnvironment, type Environment } from '../bench/runner/env'
import { METHODOLOGY_VERSION, type Row } from '../bench/runner/results'
import { compare, MIN_RANKED_N } from '../bench/runner/stats'

const ROOT = resolve(import.meta.dir, '..')
const RESULTS = join(ROOT, 'results')
const OUT = join(ROOT, 'report/out')
const FRAMEWORKS = ['nitroui', 'exact', 'expo']
const NAMES: Record<string, string> = { nitroui: 'NitroUI', exact: 'Exact', expo: 'Expo (RN)' }
const base = (id: string) => id.split('-')[0]!
const isVariant = (id: string) => id.includes('-')
const nameOf = (id: string) => (isVariant(id) ? `${NAMES[base(id)]} (${id.slice(id.indexOf('-') + 1)})` : NAMES[id] ?? id)
/** Columns present in [rows]: frameworks in order, each followed by its variants. */
const columns = (rows: Row[]) => [...new Set(rows.map((r) => r.framework))].sort((a, b) => FRAMEWORKS.indexOf(base(a)) - FRAMEWORKS.indexOf(base(b)) || a.length - b.length || a.localeCompare(b))

type Run = { id: string; env: Environment; rows: Row[] }
const versionOf = (r: Row) => r.methodologyVersion ?? 1

const runs: Run[] = existsSync(RESULTS)
  ? readdirSync(RESULTS).sort().flatMap((id) => {
      const dir = join(RESULTS, id)
      if (!existsSync(join(dir, 'results.json')) || !existsSync(join(dir, 'env.json'))) return []
      return [{ id, env: JSON.parse(readFileSync(join(dir, 'env.json'), 'utf8')), rows: JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8')) }]
    })
  : []

/**
 * Table lines: [suite, metric, variant | undefined, title, preferred method (regex) | undefined]. Rows of the same
 * metric measured another way (e.g. compilation full) go to the diagnostics table.
 */
type Line = [string, string, string | undefined, string, RegExp | undefined]
const HEADLINE: Line[] = [
  ['startup', 'ttfd', 'cold', 'Cold start → fully drawn (TTFD)', /partial|am-start/],
  ['startup', 'ttfd', 'launch', 'Process start → fully drawn (TTFD, app clock)', /app-clock/],
  ['startup', 'ttid', 'hot', 'Hot start (TTID)', /partial|am-start/],
  ['startup', 'resume', 'hot', 'Resume from background', undefined],
  ['startup', 'memoryRssAnonLastKb', 'cold', 'Memory after start (RSS anon)', /partial/],
  ['startup', 'pssAfterStart', 'cold', 'Memory after start (PSS)', undefined],
  ['startup', 'IdleMemory:Memory Physical', 'launch', 'Memory after start (physical)', undefined],
  ['scroll', 'frameDurationCpuMs', 'scroll', 'Scroll: frame CPU time', /partial/],
  ['scroll', 'frameOverrunMs', 'scroll', 'Scroll: frame overrun', /partial/],
  ['scroll', 'Scroll Deceleration Hitch Time Ratio', 'scroll', 'Scroll: hitch ratio', undefined],
  ['scroll', 'memoryRssAnonMaxKb', 'scroll', 'Scroll: peak memory (RSS anon)', /partial/],
  ['stress', 'latency:stress-create-1k->StressDone', 'stress', 'Stress: create 1,000 rows', /partial/],
  ['stress', 'latency:stress-create-10k->StressDone', 'stress', 'Stress: create 10,000 rows', /partial/],
  ['stress', 'latency:stress-update->StressDone', 'stress', 'Stress: update every 10th', /partial/],
  ['stress', 'latency:stress-swap->StressDone', 'stress', 'Stress: swap rows', /partial/],
  ['stress', 'latency:stress-clear->StressDone', 'stress', 'Stress: clear', /partial/],
  ['navigation', 'latency:row-3->DetailShown', 'navigation', 'Push detail screen', /partial/],
  ['input', 'latency:type->form-preview', 'input', 'Type 43 chars → preview updated', /partial/],
  ['size', 'apkBytes', undefined, 'APK size (arm64, release)', undefined],
  ['size', 'ipaBytes', undefined, 'IPA size (device, release, zipped)', undefined],
  ['size', 'appBundleBytes', undefined, 'Installed .app size', undefined],
  ['build', 'cleanBuild', 'release', 'Clean release build', undefined],
  ['build', 'incrementalBuild', 'release', 'Incremental release build', undefined],
]
/** Shown, never ranked: first frames (their content differs by framework), harness spans, cross-checks. */
const DIAGNOSTICS: Line[] = [
  ['startup', 'ttid', 'cold', 'Cold start → first frame (TTID)¹', undefined],
  ['startup', 'ttid', 'launch', 'XCTest launch metric (TTID)²', undefined],
  ['startup', 'launchResponsive', 'launch', 'XCTest launch until responsive²', undefined],
  ['startup', 'ttfdRunner', 'launch', 'XCTest launch() → FullyDrawn notification²', undefined],
  ['verify', 'visualComplete', 'cold', 'Screen recording: launch → visually complete³', undefined],
  ['verify', 'markerMinusVisual', 'cold', 'FullyDrawn marker − visually complete³', undefined],
  ['size', 'baselineProfileBytes', 'assets/dexopt/baseline.prof', 'Baseline profile shipped in APK', undefined],
]
const FOOTNOTES = [
  '¹ Not comparable across frameworks: NitroUI keeps the splash screen until React has rendered, so its first frame already has content; Expo and Exact draw a first frame without it. Compare TTFD.',
  '² Includes XCTest\'s launch handshake (about 1.5 s on the Simulator, the same for every framework).',
  '³ `bun bench verify-markers`: a marker more than 2 frames before the screen settles fires early, more than 3 after fires late. iOS recordings include the system launch animation.',
]

const fmt = (v: number, unit: string) => {
  if (!Number.isFinite(v)) return '—'
  if (unit === 'bytes') return v >= 1e6 ? `${(v / 1e6).toFixed(2)} MB` : `${(v / 1e3).toFixed(1)} kB`
  if (unit === 'kB') return v >= 1024 ? `${(v / 1024).toFixed(1)} MB` : `${Math.round(v)} kB`
  if (unit === 'ms' && v >= 10_000) return `${(v / 1000).toFixed(1)} s`
  return `${Math.round(v * 10) / 10} ${unit}`
}

type Cell = { median: number; p90: number; n: number; ciLow?: number; ciHigh?: number; unit: string; values: number[] }
type TableLine = { title: string; cells: Record<string, Cell>; method: string; verdict: string; ranked: Set<string> }

/**
 * Ranks the base frameworks (variants are shown, not ranked). Every framework whose difference from the best median
 * is a tie (95% interval includes 0, or under one frame for times) shares the lead. Single measurements (sizes)
 * rank by value.
 */
function verdict(cells: Record<string, Cell>, indicative = false): { verdict: string; ranked: Set<string> } {
  const bases = Object.entries(cells).filter(([id]) => !isVariant(id))
  if (bases.length < 2) return { verdict: '', ranked: new Set() }
  const sorted = [...bases].sort((a, b) => a[1].median - b[1].median)
  const [bestId, best] = sorted[0]!
  if (bases.every(([, c]) => c.n === 1)) {
    const lead = sorted.filter(([, c]) => c.median === best.median).map(([id]) => id)
    return { verdict: lead.length > 1 ? `equal: ${lead.map(nameOf).join(', ')}` : `${nameOf(bestId)} lower`, ranked: new Set(lead) }
  }
  // Build times are a few runs of minutes each (bun bench build-time): their gaps are large, but no interval is drawn.
  if (indicative) return { verdict: `${nameOf(bestId)} lower (indicative, n=${Math.min(...bases.map(([, c]) => c.n))})`, ranked: new Set([bestId]) }
  if (bases.some(([, c]) => c.n > 1 && c.n < MIN_RANKED_N)) return { verdict: `not ranked (n < ${MIN_RANKED_N})`, ranked: new Set() }
  const minEffect = best.unit === 'ms' ? undefined : 0
  const lead = [bestId, ...sorted.slice(1).filter(([, c]) => compare(best.values, c.values, minEffect).verdict !== 'a-faster').map(([id]) => id)]
  if (lead.length === bases.length) return { verdict: 'tie', ranked: new Set() }
  return { verdict: lead.length === 1 ? `${nameOf(bestId)} lower` : `tie: ${lead.map(nameOf).join(', ')}`, ranked: new Set(lead) }
}

function table(rows: Row[], app: string, platform: string, spec: Line[], diagnostics: Line[] = []): { headline: TableLine[]; diagnostics: TableLine[] } {
  const headline: TableLine[] = [], diag: TableLine[] = []
  const cellsFor = (match: (r: Row) => boolean) => {
    const cells: Record<string, Cell> = {}
    for (const r of rows.filter(match)) cells[r.framework] = { median: r.stats.median, p90: r.stats.p90, n: r.stats.n, ciLow: r.stats.ciLow, ciHigh: r.stats.ciHigh, unit: r.unit, values: r.values }
    return cells
  }
  const of = (suite: string, metric: string, variant?: string) => (r: Row) => r.app === app && r.platform === platform && r.suite === suite && r.metric === metric && (variant === undefined || r.variant === variant)
  for (const [suite, metric, variant, title, prefer] of spec) {
    const methods = [...new Set(rows.filter(of(suite, metric, variant)).map((r) => r.method))]
    if (!methods.length) continue
    const main = methods.find((m) => !prefer || prefer.test(m))
    for (const method of methods) {
      const cells = cellsFor((r) => of(suite, metric, variant)(r) && r.method === method)
      if (method === main) headline.push({ title, cells, method, ...verdict(cells, suite === 'build') })
      else diag.push({ title: `${title} [${method}]`, cells, method, verdict: '', ranked: new Set() })
    }
  }
  for (const [suite, metric, variant, title] of diagnostics) {
    for (const method of new Set(rows.filter(of(suite, metric, variant)).map((r) => r.method))) {
      const cells = cellsFor((r) => of(suite, metric, variant)(r) && r.method === method)
      diag.push({ title, cells, method, verdict: '', ranked: new Set() })
    }
  }
  return { headline, diagnostics: diag }
}

function cellText(c: Cell | undefined, bold: boolean) {
  if (!c) return '—'
  const v = fmt(c.median, c.unit)
  const ci = c.n > 1 && Number.isFinite(c.ciLow) ? ` · 95% CI ${fmt(c.ciLow!, c.unit)}–${fmt(c.ciHigh!, c.unit)}` : ''
  const sub = c.n > 1 ? ` <sub>p90 ${fmt(c.p90, c.unit)}${ci} · n=${c.n}</sub>` : ''
  return `${bold ? `**${v}**` : v}${sub}`
}

function mdLines(lines: TableLine[], cols: string[], head: string, withVerdict: boolean) {
  if (!lines.length) return ''
  const h = `| ${head} | ${cols.map(nameOf).join(' | ')} |${withVerdict ? ' verdict |' : ''} method |\n|---|${cols.map(() => '---:').join('|')}|${withVerdict ? '---|' : ''}---|`
  const body = lines.map((l) => `| ${l.title} | ${cols.map((c) => cellText(l.cells[c], l.ranked.has(c))).join(' | ')} |${withVerdict ? ` ${l.verdict} |` : ''} ${l.method} |`)
  return [h, ...body].join('\n')
}

function mdTable(rows: Row[], app: string, platform: string, variantNotes: Map<string, string>) {
  const { headline, diagnostics } = table(rows, app, platform, HEADLINE, DIAGNOSTICS)
  const cols = columns(rows.filter((r) => r.app === app && r.platform === platform))
  const out: string[] = []
  if (headline.length) out.push(mdLines(headline, cols, `${app} · ${platform}`, true))
  const notes = cols.filter(isVariant).map((id) => variantNotes.get(`${app}|${id}`) ? `- **${nameOf(id)}** is shown, not ranked: ${variantNotes.get(`${app}|${id}`)}` : '').filter(Boolean)
  if (notes.length) out.push('', ...notes)
  if (diagnostics.length) out.push('', `<details><summary>${app} · ${platform}: diagnostics (not ranked)</summary>`, '', mdLines(diagnostics, cols, 'diagnostic', false), '', '</details>')
  return out.join('\n')
}

/** Runs per environment fingerprint, keeping only rows of methodology [version]. */
function groups(version: number) {
  const byFp = new Map<string, Run[]>()
  for (const r of runs) {
    const rows = r.rows.filter((x) => (version === METHODOLOGY_VERSION ? versionOf(x) === version : versionOf(x) < METHODOLOGY_VERSION))
    if (rows.length) byFp.set(r.env.fingerprint, [...(byFp.get(r.env.fingerprint) ?? []), { ...r, rows }])
  }
  return [...byFp.entries()].sort((a, b) => b[1].at(-1)!.id.localeCompare(a[1].at(-1)!.id))
}

/** Variant notes from the manifests, for the line under a table. */
function variantNotes(): Map<string, string> {
  const notes = new Map<string, string>()
  const apps = join(ROOT, 'apps')
  for (const d of existsSync(apps) ? readdirSync(apps) : []) {
    const f = join(apps, d, 'bench.app.json')
    if (!existsSync(f)) continue
    const m = JSON.parse(readFileSync(f, 'utf8'))
    for (const [id, impl] of Object.entries<any>(m.frameworks ?? {})) if (impl.variant) notes.set(`${m.name}|${id}`, impl.variant.note)
  }
  return notes
}

/** Merge rows of all runs in one environment; later runs override earlier ones per (app, fw, platform, suite, metric, variant). */
function merged(group: Run[]): Row[] {
  const m = new Map<string, Row>()
  for (const run of group) for (const r of run.rows) m.set([r.app, r.framework, r.platform, r.suite, r.metric, r.variant, r.method].join('|'), r)
  return [...m.values()]
}

function section(version: number, notes: Map<string, string>): string[] {
  const out: string[] = []
  for (const [fp, group] of groups(version)) {
    const rows = merged(group)
    out.push(`### Environment \`${fp}\``, '', '```', describeEnvironment(group.at(-1)!.env), '```', '', `Runs: ${group.map((g) => `\`${g.id}\``).join(', ')}`, '')
    out.push('> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures. **Bold**: lowest, or not distinguishable from the lowest (95% interval of the difference includes 0, or the gap is under one frame).', '')
    const apps = [...new Set(rows.map((r) => r.app))].sort()
    for (const platform of ['android', 'ios']) for (const app of apps) {
      const t = mdTable(rows, app, platform, notes)
      if (t) out.push(t, '')
    }
  }
  return out
}

function markdown(): string {
  if (!runs.length) return '_No results yet. Run `bun bench startup -p both` on a Mac, then `bun report`._\n'
  const notes = variantNotes()
  const current = section(METHODOLOGY_VERSION, notes)
  const older = section(1, notes)
  const out = current.length ? current : [`_No results under methodology v${METHODOLOGY_VERSION} yet (see docs/METHODOLOGY.md). Run \`bun bench startup -p both\` on a Mac, then \`bun report\`._`, '']
  out.push(FOOTNOTES.join('\n\n'), '')
  if (older.length) {
    out.push('<details><summary>Older runs (methodology v1: not comparable with the tables above)</summary>', '',
      'Measured before iOS TTFD used the app\'s clock, hello had a FullyDrawn marker, Android used partial compilation and Exact variants existed. Kept for the record.', '', ...older, '</details>', '')
  }
  return out.join('\n')
}

function html(md: string): string {
  // Bar charts (inline SVG) for every headline metric, per environment/app/platform.
  const charts: string[] = []
  for (const [fp, group] of groups(METHODOLOGY_VERSION)) {
    const rows = merged(group)
    const env = group.at(-1)!.env
    charts.push(`<section><h2>Environment <code>${fp}</code></h2><pre>${escape(describeEnvironment(env))}</pre>`)
    const apps = [...new Set(rows.map((r) => r.app))].sort()
    for (const platform of ['android', 'ios']) for (const app of apps) {
      const lines = table(rows, app, platform, HEADLINE).headline
      if (!lines.length) continue
      const cols = columns(rows.filter((r) => r.app === app && r.platform === platform))
      charts.push(`<h3>${app} · ${platform}</h3><div class="grid">`)
      for (const { title, cells, verdict } of lines) {
        const max = Math.max(...Object.values(cells).map((c) => c?.p90 ?? c?.median ?? 0), 1e-9)
        const bars = cols.map((f, i) => {
          const c = cells[f]
          if (!c) return ''
          const w = (c.median / max) * 220
          const p = (c.p90 / max) * 220
          const y = 8 + i * 26
          return `<text x="0" y="${y + 13}" class="l">${escape(nameOf(f))}</text><rect x="110" y="${y}" width="${w}" height="18" class="b ${base(f)}${isVariant(f) ? ' variant' : ''}"/>`
            + (c.n > 1 ? `<line x1="${110 + p}" x2="${110 + p}" y1="${y}" y2="${y + 18}" class="p"/>` : '')
            + `<text x="${114 + Math.max(w, p)}" y="${y + 13}" class="v">${fmt(c.median, c.unit)}</text>`
        }).join('')
        charts.push(`<figure><figcaption>${escape(title)}${verdict ? ` <small>${escape(verdict)}</small>` : ''}</figcaption><svg viewBox="0 0 420 ${12 + cols.length * 26}" role="img">${bars}</svg></figure>`)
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
.b.nitroui{fill:var(--nitroui)}.b.exact{fill:var(--exact)}.b.expo{fill:var(--expo)}.b.variant{opacity:.5}.p{stroke:var(--fg);stroke-width:1.5;opacity:.6}
small{color:var(--muted)}</style></head><body>
<h1>NitroUI vs Exact vs Expo</h1><p><small>Methodology v${METHODOLOGY_VERSION}. Bars: median; tick: p90; faded bars are labelled variants (not ranked). Lower is better; see REPORT.md for intervals, n and diagnostics. Generated ${new Date().toISOString()} by <code>bun report</code>.</small></p>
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
