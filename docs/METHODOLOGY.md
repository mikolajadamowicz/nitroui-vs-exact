# Methodology

**Version 2.** Every result row records the methodology version it was measured under (`methodologyVersion`). The
report ranks only rows of the current version; older rows are shown separately and never mixed into a table with
newer ones. Version 2 changed: iOS TTFD is measured on the app's clock from process start; `hello` has a `FullyDrawn`
marker; Android's headline compilation mode is `partial`; Exact's build-time bake is a labelled variant; every row has
a confidence interval and rankings come from it.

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
2. **Android**: `arm64-v8a` only, `minSdk 31` for every app. The headline uses Macrobenchmark's
   `CompilationMode.Partial` with the app's baseline profile if it ships one (what a Play Store install gets). Whether
   an app ships one is part of what the framework gives you, so it is used; the size suite records it
   (`baselineProfileBytes`). `--compilation full` (AOT-compile everything, which helps code on the Android runtime most,
   so RN most) is a "best case" row in the diagnostics. `--method shell` (`am start -W`) compiles with
   `cmd package compile -m speed-profile` first.
3. **Same data, same assets**: `apps/feed/data/` is generated once and copied into each app (`bun run fixtures:check`).
4. **Same work: data at run time.** Every headline implementation reads the same bundled bytes at run time: NitroUI and
   Expo in JavaScript, Exact in its data module (feed: `app.ts`, which reads `exactProcess()` so its answer is never
   baked; heavy-list: the Rust data source, asked from a mount task). Exact's default build bakes resource answers into
   the compiled plan, so the first frame has the rows and no data code runs before it. That build is reported as a
   **labelled variant** (`exact-baked`), shown in its own column and never ranked against the others. Variants are
   generated from the base implementation by `tools/make-variants.ts` with the patch declared in the manifest, so
   they differ by exactly that. `hello` is each framework's template: its greeting is a literal in NitroUI and Expo
   and a resource Exact bakes, as the templates come.
5. **Idiomatic code.** Each implementation is written the ordinary way for its framework. Deviations from the spec are
   listed in `apps/feed/<framework>/BENCH_NOTES.md`.
6. **Interleaving.** Iterations are split into `--rounds` (default 3). Each round runs every target with the order
   rotated, so drift (thermals, background work) is spread over all frameworks.
7. **Same finish line.** `FullyDrawn` means the first frame that shows the first screen of content with its text
   (feed: rows with data; hello: the greeting). Images may still be loading in every framework. Each app's hook is
   in the Markers table below, and `bun bench verify-markers` checks it against a screen recording.
8. **No trimming, honest uncertainty.** All measured iterations are kept (only `--warmups` of the `am start` method are
   dropped, before any statistic). Each row shows median, p90, n and a 95% confidence interval of the median. Two
   frameworks are ranked only if the 95% bootstrap interval of the difference of their medians excludes 0 and the
   difference is at least one frame (16.7 ms) for times; otherwise the report says **tie**. Rows with fewer than 20
   samples are shown but not ranked (build times, a few runs of minutes each, get an indicative ranking). The runner
   warns when Macrobenchmark or XCTest recorded fewer iterations than asked, and notes rounds that began at a different
   thermal state in `env.json`.
9. **Environment recorded.** Every run writes `results/<run>/env.json`: Mac model/chip/cores/RAM/macOS, power source,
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
| **TTFD (fully drawn), headline** | Macrobenchmark `timeToFullDisplayMs`: launch intent → first frame after `Activity.reportFullyDrawn()`, which the marker module calls on the first `FullyDrawn` (read from the system trace) | `testFullyDrawn`: process start (`sysctl` `p_starttime`) → `FullyDrawn`, measured by the app's marker module and sent as the Darwin notification's state |
| TTID (first frame), diagnostic | Macrobenchmark `timeToInitialDisplayMs` (COLD/HOT; no WARM, see below); or `am start -W` `TotalTime` (`--method shell`) | `XCTApplicationLaunchMetric` (`testLaunch`) |
| Harness spans, diagnostic | — | `ttfdRunner` (the runner's `app.launch()` → notification) and `XCTApplicationLaunchMetric(waitUntilResponsive: true)` |
| Hot / resume | `StartupMode.HOT` | `testResume`: home → `activate()` → ready |
| Memory after start | `MemoryUsageMetric(Last)` on cold start; `dumpsys meminfo` PSS (`--method shell`) | `XCTMemoryMetric` / `XCTCPUMetric` 2 s after ready (`testIdleMemory`) |

**Why TTFD is the headline and TTID is not.** TTID is the first frame, whatever it shows. NitroUI keeps the splash
screen until React has rendered, so its first frame already has the content (its TTID equals its TTFD). Expo and
Exact draw a first frame without it. A lower TTID can therefore mean an emptier first frame, so TTID is shown in the
diagnostics only.

**Why iOS uses the app's clock.** The XCTest launch metric and the runner's own span include XCTest's launch handshake,
about 1.5 s on the Simulator for every framework, including the template apps. Process start → `FullyDrawn` on the
app's clock excludes it and starts where Android's measurement starts (the process is created right after the launch
intent).

A startup iteration ends when the app sends its `FullyDrawn` marker (the manifest's `startup` step), not when a
row view appears, so the same rule works for every framework on both platforms. A hot start runs no ready steps: the
screen is already drawn and no new marker is sent.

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
| `FullyDrawn` (feed, heavy-list) | first row's layout effect, then next frame (1 rAF iOS, 2 on Android) | Contract `task` once the rows arrived and the page is presented, `after(1, …, wait=frame)` | feed: FlashList `onLoad`, then 1 rAF; heavy-list: first row's layout effect + 1 rAF |
| `FullyDrawn` (hello) | home screen's layout effect, then next frame | `task` once the page is presented with the greeting, `after(1, …, wait=frame)` | greeting `onLayout`, then 1 rAF |
| `DetailShown` | Detail layout effect + next frame | task armed when Detail mounts, next frame | content `onLayout` + 1 rAF |
| `StressDone` | after `replaceData`, next frame | task keyed on an op counter, next frame | `useEffect` on op counter + 1 rAF |

All three are accurate to about ±1 frame, which is why a difference under one frame is reported as a tie. NitroUI's
Android path waits one extra frame because its frame callback runs before that frame's layout. On Android, Expo's
`mark` runs on the JavaScript thread and posts `reportFullyDrawn()` to the main thread (Macrobenchmark reads it only
there), which can add up to a frame against Expo. These choices are listed per app in `BENCH_NOTES.md`.

### Marker cross-check (`verify-markers`)

`bun bench verify-markers` records three cold launches per target (Android: `adb shell screenrecord`, with window,
transition and animator scales set to 0 while recording, then restored; iOS: `xcrun simctl io recordVideo`). From the
video it finds the first frame that leaves the home screen and the first frame from which the picture stays settled
("visually complete"), and compares that span with the marker's own time since process start (its `BENCH_MARK` log
line). A marker more than 2 frames before visually complete fires early (it would flatter its framework); more than 3
after fires late. It also writes a strip of the frames around each marker to `results/<run>/raw/verify-*` for a person
to look at. It is a check, not a headline metric: video timing is good to a frame or two, and iOS recordings include
the system launch animation, so read iOS results with the strips.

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

- **Simulator and emulator only.** Numbers compare frameworks on one machine; they are not phone startup times (see
  above). Startup on the iOS Simulator is not a cold start in the device sense (files stay in the host's page cache).
- **Marker resolution is about one frame**, and the hooks differ in detail per framework (table above). Gaps under a
  frame are ties by rule.
- **Images are not part of "fully drawn"** in any framework: rows count once their text is shown.
- **Exact on Android runs no UI scenarios** (its canvas host exposes no `testId` to UiAutomator).
- **iOS Swift changes in methodology v2** (marker state, `MarkerWatcher`) were written without a Mac and are verified
  by the first v2 run (`testFullyDrawn` fails loudly if the app time is missing).
- FlashList, React Navigation and Expo modules are part of what the Expo baseline pays for at startup; this is intended.
