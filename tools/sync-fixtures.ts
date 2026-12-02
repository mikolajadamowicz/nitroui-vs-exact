// Copies each app's shared fixtures (apps/<app>/data) into every framework implementation.
// Usage: bun tools/sync-fixtures.ts [--check]   (--check exits 1 if any copy differs)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const check = process.argv.includes('--check')

// Where each framework expects bundled data and images (relative to its implementation dir).
const TARGETS: Record<string, { json: string; images: string }> = {
  nitroui: { json: 'src/data', images: 'src/assets' },
  exact: { json: '.', images: 'assets' },
  expo: { json: 'assets/data', images: 'assets' },
}

let drift = 0
for (const app of readdirSync(join(ROOT, 'apps'))) {
  const data = join(ROOT, 'apps', app, 'data')
  if (!existsSync(data)) continue
  const jsonFiles = readdirSync(data).filter((f) => f.endsWith('.json'))
  const imageDirs = readdirSync(data, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  for (const [framework, target] of Object.entries(TARGETS)) {
    const impl = join(ROOT, 'apps', app, framework)
    if (!existsSync(impl)) continue
    const pairs: [string, string][] = [
      ...jsonFiles.map((f): [string, string] => [join(data, f), join(impl, target.json, f)]),
      ...imageDirs.flatMap((dir) => readdirSync(join(data, dir)).map((f): [string, string] => [join(data, dir, f), join(impl, target.images, dir, f)])),
    ]
    for (const [from, to] of pairs) {
      const same = existsSync(to) && readFileSync(from).equals(readFileSync(to))
      if (same) continue
      if (check) {
        console.error(`out of date: ${to.slice(ROOT.length + 1)}`)
        drift++
      } else {
        mkdirSync(dirname(to), { recursive: true })
        cpSync(from, to)
        console.log(`copied ${to.slice(ROOT.length + 1)}`)
      }
    }
  }
}
if (check && drift) {
  console.error(`${drift} fixture copies differ; run: bun tools/sync-fixtures.ts`)
  process.exit(1)
}
if (check) console.log('fixtures in sync')
