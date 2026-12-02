import type { Platform, Target } from '../manifest'

export type BuildKind = 'release' | 'debug'
/** Where an artifact is built for: a simulator/emulator to run, or a device to measure size. */
export type BuildFor = 'simulator' | 'device'

export interface FrameworkAdapter {
  /** Builds the app; returns the APK (android) or .app / .ipa (ios) path. */
  build(t: Target, platform: Platform, opts: { kind: BuildKind; for: BuildFor }): string
  /** Removes build outputs so the next build is a clean build. */
  clean(t: Target, platform: Platform): void
  /** The source file touched to measure an incremental build. */
  entryFile(t: Target): string
  /** Installs dependencies (bun install etc.). */
  install(t: Target): void
}
