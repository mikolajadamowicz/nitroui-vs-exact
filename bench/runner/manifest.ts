import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export const ROOT = resolve(import.meta.dir, '../..')
export const FRAMEWORKS = ['nitroui', 'exact', 'expo'] as const
export type Framework = (typeof FRAMEWORKS)[number]
export type Platform = 'ios' | 'android'
export const SCENARIOS = ['startup', 'scroll', 'stress', 'navigation', 'input', 'memory', 'size', 'build'] as const
export type Scenario = (typeof SCENARIOS)[number]

export type Step = {
  tap?: string; fling?: string; direction?: 'up' | 'down'; times?: number; type?: string; text?: string
  waitFor?: string; waitMarker?: string; back?: boolean; pauseMs?: number
}
export type Implementation = { path: string; ios: { bundleId: string }; android: { package: string; activity: string; uiUnsupported?: string }; notes?: string }
export type AppManifest = {
  name: string
  description: string
  frameworks: Partial<Record<Framework, Implementation>>
  markers?: string[]
  fullyDrawnMarker?: string
  scenarios: Scenario[]
  scenarioSteps?: Partial<Record<string, Step[]>>
  /** Absolute directory of the manifest (added on load). */
  dir: string
}

/** One app × framework pair, the unit every suite iterates over. */
export type Target = { app: AppManifest; framework: Framework; impl: Implementation; dir: string }

export function loadManifests(): AppManifest[] {
  const apps = join(ROOT, 'apps')
  return readdirSync(apps)
    .filter((d) => existsSync(join(apps, d, 'bench.app.json')))
    .sort()
    .map((d) => {
      const dir = join(apps, d)
      const m = JSON.parse(readFileSync(join(dir, 'bench.app.json'), 'utf8')) as AppManifest
      delete (m as any).$schema
      return { ...m, dir }
    })
}

/** Light structural validation mirroring bench/schema/bench.app.schema.json (no dependency on a schema library). */
export function validate(m: AppManifest): string[] {
  const errors: string[] = []
  const e = (msg: string) => errors.push(`${m.name ?? m.dir}: ${msg}`)
  if (!/^[a-z][a-z0-9-]*$/.test(m.name ?? '')) e('name must be lowercase-hyphenated')
  if (!m.dir.endsWith(`/${m.name}`)) e(`name "${m.name}" must match its directory`)
  if (!m.description) e('description is required')
  const fws = Object.entries(m.frameworks ?? {})
  if (fws.length === 0) e('at least one framework implementation is required')
  for (const [fw, impl] of fws) {
    if (!(FRAMEWORKS as readonly string[]).includes(fw)) e(`unknown framework "${fw}" (known: ${FRAMEWORKS.join(', ')})`)
    if (!impl?.path) e(`${fw}.path is required`)
    else if (!existsSync(join(m.dir, impl.path))) e(`${fw}.path "${impl.path}" does not exist`)
    if (!impl?.ios?.bundleId) e(`${fw}.ios.bundleId is required`)
    if (!impl?.android?.package || !impl?.android?.activity) e(`${fw}.android.package and .activity are required`)
  }
  for (const s of m.scenarios ?? []) if (!(SCENARIOS as readonly string[]).includes(s)) e(`unknown scenario "${s}"`)
  if (m.fullyDrawnMarker && !(m.markers ?? []).includes(m.fullyDrawnMarker)) e('fullyDrawnMarker must be listed in markers')
  const stepKeys = new Set(['tap', 'fling', 'direction', 'times', 'type', 'text', 'waitFor', 'waitMarker', 'back', 'pauseMs'])
  for (const [scenario, steps] of Object.entries(m.scenarioSteps ?? {})) {
    for (const step of steps ?? []) {
      for (const k of Object.keys(step)) if (!stepKeys.has(k)) e(`scenarioSteps.${scenario}: unknown step key "${k}"`)
      if (step.waitMarker && !(m.markers ?? []).includes(step.waitMarker)) e(`scenarioSteps.${scenario}: marker "${step.waitMarker}" not in markers`)
    }
    if (scenario !== 'startup' && !(m.scenarios ?? []).includes(scenario as Scenario)) e(`scenarioSteps.${scenario} has no matching entry in scenarios`)
  }
  return errors
}

export function targets(opts: { apps?: string[]; frameworks?: string[] } = {}): Target[] {
  const out: Target[] = []
  for (const app of loadManifests()) {
    if (opts.apps?.length && !opts.apps.includes(app.name)) continue
    for (const fw of FRAMEWORKS) {
      const impl = app.frameworks[fw]
      if (!impl) continue
      if (opts.frameworks?.length && !opts.frameworks.includes(fw)) continue
      out.push({ app, framework: fw, impl, dir: join(app.dir, impl.path) })
    }
  }
  return out
}

export const label = (t: Target) => `${t.app.name}/${t.framework}`

/** Steps encoded for transport through instrumentation args / env (URL-safe base64 JSON). */
export const encodeSteps = (steps: Step[] | undefined) => Buffer.from(JSON.stringify(steps ?? [])).toString('base64url')
