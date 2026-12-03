# Methodology

## What is compared

| | NitroUI | Exact | Expo (baseline) |
|---|---|---|---|
| Version | `nitro-ui-*` 0.2.1 | `vendor/exact` submodule (SHA in every result) | Expo SDK 58, React Native 0.88 |
| UI | React → UIKit / Android Views | Contract → Rust VM → UIKit / HWUI canvas | React → Fabric → UIKit / Android Views |
| JS | Static Hermes (framework compiled to native) + Hermes bytecode | Hermes for `app.ts` only, loaded after first paint | Hermes bytecode |
| List | `List` (UICollectionView / RecyclerView) | `list virtualized=true` | `@shopify/flash-list` 2 |
| Navigation | `nitro-ui-navigation` | Contract `routes` | React Navigation 7 (native-stack, bottom-tabs) |

## Fairness rules

1. **Release builds only** for performance and size, signed with a debug key.
2. **Android**: `arm64-v8a` only, `minSdk 31` for every app. Before measuring, the runner AOT-compiles each app with
   `cmd package compile -m speed-profile` (`--method shell`), or Macrobenchmark applies `CompilationMode.Partial`
   (baseline profile if the app ships one, like a Play Store install). NitroUI's template ships
   `assets/dexopt/baseline.prof`; whether an app ships one is part of what the framework gives you, so it is used.
   `--compilation none|full` removes that difference when needed.
3. **Same data, same assets**: `apps/feed/data/` is generated once and copied into each app (`bun run fixtures:check`).
4. **App code supplies the data.** In every framework, JS/TS reads the bundled JSON. Exact can bake resource answers into
   its compiled plan at build time, which would put the rows into the first frame with no TypeScript running. The feed
   app opts out (`loadItems` reads `exactProcess()`, which is never baked) so that all three do the same work.
   An "Exact, baked" variant is a candidate extra target.
5. **Idiomatic code.** Each implementation is written the ordinary way for its framework. Deviations from the spec are
   listed in `apps/feed/<framework>/BENCH_NOTES.md`.
6. **Interleaving.** Iterations are split into `--rounds` (default 3). Each round runs every target with the order
   rotated, so drift (thermals, background work) is spread over all frameworks.
7. **Environment recorded.** Every run writes `results/<run>/env.json`: Mac model/chip/cores/RAM/macOS, power source,
   low-power mode and thermal state; simulator device type, iOS runtime and Xcode; emulator AVD, device profile,
   system image and revision, emulator version, RAM/cores/GPU mode; toolchains; framework versions; repo commit.
   The report groups runs by an environment fingerprint and never puts different environments in one table.

## Simulators and emulators

Runs use the iOS Simulator and Android Emulator on a Mac (the agreed setup). They are useful for **relative** comparison
between frameworks on the same machine, not for absolute numbers:

- The iOS Simulator runs x86/arm64 macOS code with the host's CPU and memory, no device thermal limits, and a
  different GPU path. Launch closures, dyld caches and I/O differ from a phone.
- The Android Emulator (arm64 image on Apple Silicon) is closer, but CPU scheduling and GPU (`hw.gpu.mode=host`) differ.
- Use the standard devices (`bun bench setup-devices`): AVD `bench-pixel-api36` (Pixel 8 profile, API 36 Google APIs
  arm64, 4 GB, 4 cores, host GPU, cold boot) and simulator `bench-iphone` (newest iPhone Pro on the newest runtime).

## Metrics and how they are measured

### Startup

| Metric | Android | iOS |
|---|---|---|
| TTID (first frame) | Macrobenchmark `StartupTimingMetric.timeToInitialDisplayMs` (COLD/HOT; no WARM, see below); or `am start -W` `TotalTime` (`--method shell`) | `XCTApplicationLaunchMetric` (`testLaunch`) |
| TTFD (fully drawn) | `timeToFullDisplayMs` from `Activity.reportFullyDrawn()`, which the marker module calls on the first `FullyDrawn` | `testFullyDrawn`: the test's uptime before `app.launch()` → `FullyDrawn` Darwin notification |
| Launch responsive | — | `XCTApplicationLaunchMetric(waitUntilResponsive: true)` |
| Hot / resume | `StartupMode.HOT` | `testResume`: home → `activate()` → ready |
| Memory after start | `MemoryUsageMetric(Last)` on cold start; `dumpsys meminfo` PSS (`--method shell`) | `XCTMemoryMetric` / `XCTCPUMetric` 2 s after ready (`testIdleMemory`) |

`hello` has no marker (NitroUI 0.2.1 has no test-id prop, and hello stays the stock template), so only TTID applies to it.

A feed startup iteration ends when the app sends its `FullyDrawn` marker (the manifest's `startup` step), not when a
row view appears, so the same rule works for every framework on both platforms.

There is no Android warm start. Warm start destroys the Activity and creates a new one in the same process, and
NitroUI 0.2.1 throws `NitroUI currently supports one Activity per process` from `AndroidHost.attach`. No framework runs
it, so every column covers the same modes.

### UI scenarios (`scroll`, `stress`, `navigation`, `input`)

Exact is not measured in these on Android. Its Android host draws to a canvas and does not put `testId` in the
accessibility tree, so UiAutomator cannot find or tap its views (`android.uiUnsupported` in `apps/feed/bench.app.json`).
iOS maps `testId` to the accessibility identifier, so Exact runs them there.

Each iteration starts a fresh process, waits for the ready steps, then runs the manifest's steps:

- Android: Macrobenchmark `FrameTimingMetric` (`frameDurationCpuMs`, `frameOverrunMs`, `frameCount`; reported over all
  frames of all iterations) and `MemoryUsageMetric(Max)`.
- iOS: `XCTClockMetric`, `XCTMemoryMetric`, `XCTCPUMetric`, and `XCTOSSignpostMetric` scroll deceleration and dragging
  (hitch time ratio).
- **Tap → marker latency**: the test reads the system uptime clock, taps, and waits for the app's marker
  (Android: the `BENCH_MARK` logcat line carries the app's `SystemClock.uptimeMillis()`; iOS: the Darwin notification
  `com.bench.marker.<name>` is timed on arrival). This includes event injection by UiAutomator/XCUITest, which is the
  same for every framework.

### Markers

Each app calls `mark(name)` from its framework's shared module (`packages/marker-<framework>`). When it is called:

| Marker | NitroUI | Exact | Expo |
|---|---|---|---|
| `FullyDrawn` | first feed row's layout effect, then next frame (1 rAF iOS, 2 on Android) | Contract `task` once items arrived and the page is presented, `after(1, …, wait=frame)` | FlashList `onLoad`, then 1 rAF |
| `DetailShown` | Detail layout effect + next frame | task armed when Detail mounts, next frame | content `onLayout` + 1 rAF |
| `StressDone` | after `replaceData`, next frame | task keyed on an op counter, next frame | `useEffect` on op counter + 1 rAF |

All three are accurate to about ±1 frame. NitroUI's Android path waits one extra frame because its frame callback runs
before that frame's layout. These choices are listed per app in `BENCH_NOTES.md`.

### Size

- Android: the release APK (arm64-v8a), with a breakdown of compressed and uncompressed bytes for native libraries,
  dex, JS/plan, resources and other assets (`unzip -v`). Exact links its compiled plan, Hermes bytecode and bundled
  data into `libexactcanvas.so`, so for Exact they count under native libraries and `jsOrPlan` is absent.
- iOS: an **unsigned device (iphoneos) release build**, zipped as an IPA, plus the installed `.app` size, the
  executable, `Frameworks/`, and the JS/plan files. Simulator builds are not used for size.

### Build time

`bun bench build-time`: clean release build (framework build outputs removed; dependencies and global caches kept),
then an incremental build after touching the entry source (`src/App.tsx`, `app.contract`, `App.tsx`). Up to 5
iterations. For Expo, "clean" also regenerates `ios/`/`android/` with `expo prebuild` (Continuous Native Generation).

## Known limitations

- Harness code (Kotlin/Swift) and the marker modules were written without access to a Mac in the first pass; first runs
  may need fixes (see the README's status).
- Startup on the iOS Simulator is not a cold start in the device sense (files stay in the host's page cache).
- FlashList, React Navigation and Expo modules are part of what the Expo baseline pays for at startup; this is intended.
