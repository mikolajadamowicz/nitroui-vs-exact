# Plan: NitroUI vs Exact (+ Expo baseline) benchmark repo

## Context
We want a repo that builds the **same example app** in three frameworks and measures startup time and other runtime/build characteristics:
- **NitroUI** (Margelo, `nitro-ui-*` 0.2.1): React + TS rendered to UIKit / Android Views, Static Hermes compiled release builds, Bun-only CLI.
- **Exact** (Expo, pre-1.0, built from checkout, `main` @ `515c511f`): Contract DSL compiled to a plan run by a Rust VM; TS data logic on Hermes, loaded *after* first paint.
- **Expo baseline** (React Native, New Architecture, Hermes): control so numbers have a familiar reference.

Decisions taken with the user: **iOS + Android**, **include RN/Expo baseline**, **full suite in v1**, **runs on a local Mac with iOS Simulator + Android Emulator** (numbers are relative, not device-representative; this is stated in every report).

The repo currently holds only `README.md` and the earlier draft `PLAN.md`, which this plan replaces.

## Existing app vs our own → **we create our own benchmark apps**
Candidates considered:
| Candidate | Why not as-is |
|---|---|
| RealWorld "Conduit" | De-facto cross-framework demo, but needs a backend (network noise in startup). Exact's `apps/realworld` is **web-only**; no NitroUI version. |
| js-framework-benchmark | Industry standard for render ops, but web/DOM-only. |
| TodoMVC / HN clones | Too trivial for lists/navigation; no shared mobile implementations. |
| Exact samples (Shelf, Caltrain) | Exact-only, Contract-specific; would have to be ported to the other two anyway. |
No open-source app exists in all three frameworks (NitroUI is 0.2.x, Exact pre-1.0), so any choice means writing 3 implementations. We therefore write **our own spec**, borrowing from the standards: js-framework-benchmark ops (create 1k/10k, update every 10th, swap, clear) for the Stress screen, and a Conduit-like offline feed→detail flow (bundled data, no network). An **offline Conduit port** and **Exact's Shelf port** are listed as future apps the structure supports.

## Multi-app architecture (add more apps later)
The harness is generic; each benchmark app is a folder with a manifest:
```
apps/<app>/bench.app.json     { name, description, frameworks: { nitroui: {path, iosBundleId, androidPackage, androidActivity, build: {...}}, exact: {...}, expo: {...} },
                                markers: ["FullyDrawn", ...], scenarios: ["startup", "scroll", "stress", ...],
                                scenarioSteps: { scroll: [{fling: "feed-list", times: 5}], stress: [{tap: "stress-create-1k", waitMarker: "StressDone"}] } }
apps/<app>/<framework>/       the implementation
```
- `bench/runner` discovers `apps/*/bench.app.json`; `bun bench startup --app feed,hello --framework all --platform android`.
- Macrobenchmark and XCUITest suites are **parameterized**: they receive package/bundle id + scenario steps (as instrumentation args / test-plan env JSON) and execute declarative steps (tap/fling/type/wait-for-marker by accessibility id). Adding an app = add folder + manifest; no harness code changes unless it needs a new step type.
- A framework is optional per app (manifest lists which exist), so apps can compare subsets.
- `bun bench new-app <name>` scaffolds the folder + manifest skeleton + the three framework templates with the marker module pre-wired.
- Shared marker module lives once per framework in `packages/marker-<framework>/` and is linked into every app.

v1 apps: **`hello`** (template, boot cost only) and **`feed`** (full spec below).

## Categories & metrics (all three frameworks, both platforms)
| # | Category | Metrics | Tooling |
|---|---|---|---|
| A | Startup | Cold TTID (first frame), cold TTFD (feed rows with data visible), warm, hot; for **Hello** app and **Bench** app | Android: Macrobenchmark `StartupTimingMetric` + `am start -W -S`; iOS: XCUITest `XCTApplicationLaunchMetric` + `os_signpost` `FullyDrawn` via `XCTOSSignpostMetric` |
| B | Rendering | Scroll 1k / 10k list (frame p50/p90/p99, jank %, iOS hitch ratio), list mount time, stress ops (create 1k/10k, update every 10th, swap, clear), push-nav latency, text-input latency | Macrobenchmark `FrameTimingMetric` + UiAutomator; XCUITest + `XCTOSSignpostMetric` (scroll deceleration + custom signposts) |
| C | Resources | Memory idle after launch and peak after scroll; CPU time during startup / scroll | `dumpsys meminfo` PSS, Macrobenchmark `MemoryUsageMetric`; iOS `XCTMemoryMetric`, `XCTCPUMetric` |
| D | Size | Android release APK (arm64-v8a), iOS unsigned device archive `.app`/IPA, JS/bytecode payload, native lib breakdown | `bench/size` scripts (unzip -l, du, bundletool optional) |
| E | Build / DX | Clean + incremental build time (debug & release, per platform), dev reload time (semi-manual protocol), LOC/files for the spec, setup steps | `bench/build` timing script (N=3); `cloc` |
| F | Maturity | Native modules, ecosystem reuse, platform fidelity, a11y spot check, docs/stability | `docs/SCORECARD.md` (qualitative) |

## Fairness rules (documented in `docs/METHODOLOGY.md`)
- Release builds only for perf/size; all signed with debug keystore locally.
- Android: **arm64-v8a only** for all apps (Exact's Hermes is arm64-only; Apple Silicon emulator is arm64). minSdk aligned to **31** (Exact default) for all.
- Same fixtures/assets for all apps; idiomatic code per framework (native recycled list in each: NitroUI `List`, Exact `list virtualized=true`, Expo `FlashList`).
- Exact data loaded via **TS** (`app.ts` imports JSON) — same "JS supplies data" model as the others. TTFD marker fires only when data rows are visible, so Exact's empty-first-frame is not counted as fully drawn.
- Pinned versions: NitroUI npm 0.2.1, Exact git submodule SHA, Expo SDK pinned at scaffold; toolchain versions (Xcode, NDK, emulator image, simulator runtime) captured in each result file.
- 30 iterations (2 warmups discarded), apps interleaved, p50/p90/stddev reported.

## Run environment log (captured automatically on every run)
`bench/runner/env.ts` collects an `environment` block written into every `results/<run-id>/env.json` and printed as a header in every report:
- **Host Mac**: model identifier + marketing name (`sysctl hw.model`, `system_profiler SPHardwareDataType`), chip (e.g. M3 Pro), CPU core counts (P/E), RAM, macOS version + build (`sw_vers`), power source / low-power mode (`pmset -g batt`), thermal state at start/end (`pmset -g therm`).
- **iOS Simulator**: device type (e.g. iPhone 17 Pro), runtime/iOS version + build, simulator UDID (`xcrun simctl list -j`), Xcode version + build (`xcodebuild -version`).
- **Android Emulator**: AVD name, device profile, system image (API level, ABI, Google APIs/Play tag, image revision), emulator version (`emulator -version`), configured RAM / CPU cores / GPU mode / storage (`~/.android/avd/<name>.avd/config.ini`), Android build fingerprint (`adb shell getprop ro.build.fingerprint`), snapshot/cold-boot mode.
- **Toolchains**: Bun, Node, JDK, Gradle/AGP, Android SDK build-tools, NDK, CMake, Rust (`rustc -V`), CocoaPods.
- **Frameworks under test**: NitroUI package versions, Exact submodule SHA, Expo SDK + React Native versions, plus this repo's git SHA and dirty flag.
- **Run parameters**: suite, apps, iterations, start/end timestamps, total duration.

Reports group results by environment fingerprint and **refuse to put runs from different environments in the same comparison table** (they appear as separate sections), so runs on different Macs/emulators can be logged side by side without being mixed. Recommended standard AVD (`bench-pixel-api36`: Pixel 8 profile, API 36 arm64 Google APIs, 4 GB RAM, 4 cores, GPU host, cold boot) and simulator (latest iPhone Pro on newest runtime) are created by `bun bench setup-devices` so runs on different machines use identical virtual devices.

## Repository layout
```
README.md                     summary + latest results table
docs/METHODOLOGY.md, docs/SCORECARD.md, docs/SETUP.md (Mac prerequisites)
apps/
  hello/  bench.app.json, SPEC.md, nitroui/ exact/ expo/
  feed/   bench.app.json, SPEC.md, data/ (items-1k/10k.json, avatars/*.png, seeded generator),
          nitroui/ (create-nitro-ui@0.2.1; ios/ android/ committed)
          exact/   (exact new; app.contract, app.ts, app.json, modules/)
          expo/    (create-expo-app blank-typescript + prebuild)
packages/marker-nitroui/ marker-exact/ marker-expo/   shared mark(name) native modules
tools/sync-fixtures.ts       copies an app's data/ into each framework implementation
vendor/exact/                 git submodule pinned to 515c511f
bench/
  android/                    Gradle project: :macrobenchmark module (targets any package via instrumentation arg), adb scripts
  ios/                        Xcode project LaunchBench (XCUITest using XCUIApplication(bundleIdentifier:))
  size/  build/
  runner/                     bun CLI: `bun bench <suite> --platform ios|android --apps ... -n 30`
results/<date>-<host>/<suite>.json
report/                       `bun report` → results/latest.md + report.html (charts)
```
App IDs: `com.bench.<app>.<framework>` so the harness addresses every app uniformly.

## Why separate `hello` and `feed` apps
`hello` = near-unmodified template → pure framework boot cost. `feed` = full spec, always launches into the Feed tab → realistic first render. Avoids launch-arg plumbing that differs per framework (Exact Android reads env at build time) and could skew startup.

## `feed` app spec (`apps/feed/SPEC.md`)
1. **Feed tab (home)**: list of 1k items (avatar + title + subtitle) from bundled JSON. On first rows visible → emit `FullyDrawn` marker.
2. **Detail** (stack push from row): large image, text, toggle button; emits `DetailShown` marker.
3. **Form tab**: 3 text inputs, live derived preview text.
4. **Stress tab**: buttons create 1k / create 10k / update every 10th / swap rows / clear; each op emits begin/end signposts.
Every interactive element gets a stable accessibility identifier (`feed-list`, `row-0`, `stress-create-1k`, …) used by XCUITest/UiAutomator.

## Instrumentation (one tiny native module per framework, same API: `mark(name)`)
- Android: `mark("FullyDrawn")` → `activity.reportFullyDrawn()` + `Trace` section + logcat line with `SystemClock.uptimeMillis() - Process.getStartUptimeMillis()`.
- iOS: `os_signpost(.event, log: "bench", name)` + log line with ms since process start (sysctl `kp_proc.p_starttime`).
- Per framework:
  - NitroUI: Nitro module via `bun run nitro-ui module Bench` (Swift/Kotlin), called from JS after list's first layout.
  - Exact: `modules/android/Module.kt` + `modules/apple/*.swift` (ExactModule), invoked from an action once the resource resolves; fallback = subclass `ExactActivity` driver (`drive()` calls reportFullyDrawn) on Android, small host patch on iOS if the module can't run post-render — documented if needed.
  - Expo: local Expo module (`npx create-expo-module --local bench-marker`), called in FlashList `onLoad`.

## Implementation phases
1. **Scaffold** — submodule Exact + `exact setup`; manifest JSON schema; generate `hello` and `feed` × 3 frameworks with official CLIs; set IDs, arm64-only, minSdk 31; `docs/SETUP.md`; fixture generator + sync. Replace `PLAN.md` with this plan (moved to `docs/PLAN.md`).
2. **Feed app + markers** — implement spec in all three; `packages/marker-*`; a11y IDs; `bench.app.json` for both apps.
3. **Generic harness + startup** — manifest-driven runner; `bench/android` Macrobenchmark (StartupTimingMetric, suppress EMULATOR error, COLD/WARM/HOT), `bench/ios` XCUITest launch + signpost metrics, both reading package/bundle id + steps from args; runner writes JSON; `bun bench new-app`.
4. **Rendering + resources** — scroll/frame, stress, nav, input, memory/CPU tests on both harnesses.
5. **Size + build/DX** — scripts for APK/IPA breakdown and timed clean/incremental builds; dev-reload protocol.
6. **Report** — `bun report` aggregates results → README table + `report.html`; fill `docs/SCORECARD.md`.
Commit + push per phase to `claude/brave-tesla-00xycp`.

## Limits of this cloud session
No KVM / macOS here: I can scaffold, write all code, run typecheck, fixture generation and (if SDK/NDK install succeeds) Android Gradle builds. iOS builds and all perf runs must be executed on the user's Mac; scripts will be written so one command runs each suite.

## Verification
- Fixture generator deterministic (same hash twice); manifests validate against schema (`bun bench validate`).
- Extensibility check: `bun bench new-app sample` produces a manifest the runner lists and can build without harness edits (then deleted).
- Each app: typecheck (`bun run typecheck` / `tsc`; `exact contract types`), and on Mac `bun bench build --all` builds 6 apps × 2 platforms in release.
- Smoke: `bun bench startup --platform android --apps all -n 3` and `--platform ios` produce `results/*.json` with TTID & TTFD for all 6 apps; TTFD > TTID for bench apps.
- `bun report` renders README table with no missing cells, and the report header shows Mac model/chip/RAM/macOS, simulator device + iOS runtime, emulator AVD + API/system image + emulator version.
- Manual: open each bench app, confirm all 4 screens behave identically per spec.

## Implementation notes (added during phase 1)
- Exact is pinned to `db40227e` (HEAD of `main` on 2026-12-02 when the submodule was added), not the `515c511f` researched earlier.
- Exact's repo already ships cross-framework benchmarks in `vendor/exact/bench/`: `heavy-list` (10k rich chat rows: Exact, SwiftUI, UIKit, Expo `@expo/ui`, Android Views/Compose; spec in `bench/heavy-list/SPEC.md`), `list`, and `cold-start` (`am start -W` method). Porting `heavy-list` to NitroUI is the strongest candidate for the third benchmark app, since three of its implementations already exist.
- The Stress screen's 1k/10k rows are generated in code (js-framework-benchmark style) instead of bundling a 10k JSON (3.8 MB), so bundle size doesn't skew startup. Only `items-1k.json` (384 KB) is bundled.
- Framework build logic sits in per-framework adapters (`bench/runner/frameworks/<fw>.ts`), not in manifests. Adding an app needs only a manifest; adding a framework needs one adapter.
