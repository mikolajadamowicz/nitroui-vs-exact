import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { run, runLive } from '../exec'
import type { FrameworkAdapter } from './types'
import { newest, required } from './util'

// NitroUI: `nitro-ui` CLI (bun run android|ios). ios/ and android/ are checked in.
export const nitroui: FrameworkAdapter = {
  install(t) {
    run(['bun', 'install'], { cwd: t.dir })
  },
  entryFile: (t) => join(t.dir, 'src/App.tsx'),
  clean(t, platform) {
    for (const p of platform === 'android' ? ['android/app/build', 'android/.gradle', '.nitro/android/apks'] : ['.nitro/build'])
      rmSync(join(t.dir, p), { recursive: true, force: true })
  },
  build(t, platform, { kind, for: target }) {
    const release = kind === 'release' ? ['--release'] : []
    if (platform === 'android') {
      runLive(['bun', 'run', 'android', '--build-only', ...release, '--abi', 'arm64-v8a'], { cwd: t.dir })
      const variant = kind
      const meta = join(t.dir, '.nitro/android/apks', `${variant}.json`)
      if (existsSync(meta)) {
        const m = JSON.parse(readFileSync(meta, 'utf8'))
        const el = (m.elements ?? []).find((e: any) => !e.filters?.length || e.filters.some((f: any) => f.value === 'arm64-v8a')) ?? m.elements?.[0]
        if (el?.outputFile) return required(resolve(join(t.dir, '.nitro/android/apks'), el.outputFile), 'APK')
      }
      return required(newest(join(t.dir, 'android/app/build/outputs/apk', variant), /\.apk$/), 'APK')
    }
    if (target === 'simulator') {
      runLive(['bun', 'run', 'ios', '--build-only', ...release], { cwd: t.dir })
      const config = kind === 'release' ? 'Release' : 'Debug'
      return required(newest(join(t.dir, '.nitro/build/Build/Products', `${config}-iphonesimulator`), /\.app$/, 1), '.app')
    }
    // Device build for size: same project, generic iOS destination, unsigned.
    const derived = join(t.dir, '.nitro/build-device')
    runLive(['xcodebuild', '-project', join(t.dir, 'ios/NitroUI.xcodeproj'), '-scheme', 'NitroUI', '-configuration', 'Release',
      '-destination', 'generic/platform=iOS', '-derivedDataPath', derived, 'CODE_SIGNING_ALLOWED=NO', 'build'], { cwd: t.dir })
    return required(newest(join(derived, 'Build/Products/Release-iphoneos'), /\.app$/, 1), '.app')
  },
}
