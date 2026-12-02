import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { run, runLive } from '../exec'
import type { FrameworkAdapter } from './types'
import { newest, required } from './util'

// Expo: Continuous Native Generation. `expo prebuild` writes ios/ and android/ (gitignored), then plain Gradle / xcodebuild.
function prebuild(dir: string, platform: 'ios' | 'android') {
  if (!existsSync(join(dir, platform))) runLive(['bunx', 'expo', 'prebuild', '--platform', platform], { cwd: dir, env: { CI: '1' } })
}

export const expo: FrameworkAdapter = {
  install(t) {
    run(['bun', 'install'], { cwd: t.dir })
  },
  entryFile: (t) => join(t.dir, 'App.tsx'),
  clean(t, platform) {
    // Clean build = regenerate native project too (what CNG users get on a fresh checkout / CI).
    rmSync(join(t.dir, platform), { recursive: true, force: true })
    rmSync(join(t.dir, 'build-artifacts'), { recursive: true, force: true })
  },
  build(t, platform, { kind, for: target }) {
    prebuild(t.dir, platform)
    if (platform === 'android') {
      const task = kind === 'release' ? 'assembleRelease' : 'assembleDebug'
      runLive(['./gradlew', task, '-PreactNativeArchitectures=arm64-v8a'], { cwd: join(t.dir, 'android') })
      return required(newest(join(t.dir, 'android/app/build/outputs/apk', kind), /\.apk$/), 'APK')
    }
    const workspace = readdirSync(join(t.dir, 'ios')).find((f) => f.endsWith('.xcworkspace'))
    if (!workspace) throw new Error('expo prebuild produced no .xcworkspace (is CocoaPods installed?)')
    const scheme = workspace.replace('.xcworkspace', '')
    const config = kind === 'release' ? 'Release' : 'Debug'
    const sdk = target === 'simulator' ? 'iphonesimulator' : 'iphoneos'
    const derived = join(t.dir, 'build-artifacts', sdk)
    runLive(['xcodebuild', '-workspace', join(t.dir, 'ios', workspace), '-scheme', scheme, '-configuration', config,
      '-destination', target === 'simulator' ? 'generic/platform=iOS Simulator' : 'generic/platform=iOS',
      '-derivedDataPath', derived, 'CODE_SIGNING_ALLOWED=NO', 'build'], { cwd: t.dir })
    return required(newest(join(derived, 'Build/Products', `${config}-${sdk}`), /\.app$/, 1), '.app')
  },
}
