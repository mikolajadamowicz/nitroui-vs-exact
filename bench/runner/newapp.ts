import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './manifest'

/** `bun bench new-app <name>`: scaffolds apps/<name>/ with a manifest and spec; the implementations are created with each framework's CLI (printed). */
export function newApp(name: string) {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error('app name must be lowercase-hyphenated')
  const dir = join(ROOT, 'apps', name)
  if (existsSync(dir)) throw new Error(`apps/${name} already exists`)
  mkdirSync(dir, { recursive: true })
  const pascal = name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase())
  const flat = name.replace(/-/g, '')
  const manifest = {
    $schema: '../../bench/schema/bench.app.schema.json',
    name,
    description: 'TODO: what this app exercises.',
    frameworks: {
      nitroui: { path: 'nitroui', ios: { bundleId: `com.bench.${flat}.nitroui` }, android: { package: `com.bench.${flat}.nitroui`, activity: `com.example.${flat}nitro.MainActivity` } },
      exact: { path: 'exact', ios: { bundleId: `com.bench.${flat}.exact` }, android: { package: `com.bench.${flat}.exact`, activity: 'dev.exact.app.MainActivity' } },
      expo: { path: 'expo', ios: { bundleId: `com.bench.${flat}.expo` }, android: { package: `com.bench.${flat}.expo`, activity: `com.bench.${flat}.expo.MainActivity` } },
    },
    markers: ['FullyDrawn'],
    fullyDrawnMarker: 'FullyDrawn',
    scenarios: ['startup', 'memory', 'size', 'build'],
    scenarioSteps: { startup: [{ waitFor: 'root' }] },
  }
  writeFileSync(join(dir, 'bench.app.json'), JSON.stringify(manifest, null, 2) + '\n')
  writeFileSync(join(dir, 'SPEC.md'), `# \`${name}\` app spec\n\nTODO: screens, accessibility ids, markers. See apps/feed/SPEC.md for the format.\n`)
  console.log(`Created apps/${name}/ (bench.app.json, SPEC.md). Next, create the implementations:

  cd apps/${name} && bunx create-nitro-ui@0.2.1 ${pascal}Nitro && mv ${pascal}Nitro nitroui
     then: applicationId/bundle id com.bench.${flat}.nitroui, minSdk 31, nitroUIAbis=arm64-v8a (see apps/feed/nitroui)
  (cd vendor/exact && bun scripts/exact.mjs new ../../apps/${name}/exact --name "${pascal} Exact" --bundle-id com.bench.${flat}.exact --with ios,android)
  cd apps/${name} && bunx create-expo-app@latest ${name}-expo --template blank-typescript --no-install && mv ${name}-expo expo
     then: app.json ids + expo-build-properties (see apps/feed/expo/app.json)

Wire the marker module (packages/marker-<framework>), set the accessibility ids your scenarioSteps use,
remove frameworks you don't implement from bench.app.json, then: bun bench validate`)
}
