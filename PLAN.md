# NitroUI vs Exact — Benchmark Plan (draft)

Status: **draft for discussion**. Open questions are listed at the bottom.

## 1. What we are comparing

| | NitroUI | Exact |
|---|---|---|
| Source | https://nitro-ui.com/docs | https://github.com/expo/exact |
| UI authoring | React + TypeScript (`nitro-ui-renderer`) | `Contract` DSL (compiled to plan/bytecode) + TS/Rust for data logic |
| Runtime | React reconciler, synchronous main-thread rendering, Nitro v1 bridge, Static Hermes compiled release builds, Hermes bytecode for app code | Rust VM executes the plan; Hermes only for app TS logic; "no app JS before first pixel" |
| Native views | UIKit / Android Views | UIKit/AppKit; Android = HWUI Canvas + Material 3 (custom-drawn, native `EditText`) |
| Layout | Pluggable, default "Starlight" | Patched Taffy |
| Platforms | iOS, Android | Web, macOS, iOS, Android, Linux (+ early Windows, tvOS, watchOS) |
| Scaffold | `bunx create-nitro-ui@latest <name>` | `bun scripts/exact.mjs new <dir>` (from a repo checkout) |
| Stated perf claims | none on startup | 100 ms p50 cold start target; ~90 ms median Android cold start |
| Maturity | released packages | pre-1.0, "changes daily", no packaged release |

**Common ground = iOS + Android.** That is the comparison surface. (Exact web/macOS are out of scope unless we decide otherwise.)

## 2. Comparison categories

### A. Startup (primary)
| Metric | Definition | Android | iOS |
|---|---|---|---|
| Cold start → first frame (TTFF) | process start → first frame drawn | `am start -W -S` `TotalTime`; Macrobenchmark `StartupTimingMetric` (`timeToInitialDisplayMs`) | `XCTApplicationLaunchMetric`; Instruments App Launch |
| Cold start → fully drawn (TTFD) | process start → real content (list populated) visible | `reportFullyDrawn()` → `timeToFullDisplayMs` | `os_signpost` emitted by app, measured via `XCTOSSignpostMetric` / `log stream` |
| Warm start | process alive, activity/scene recreated | `am start -W` after `HOME` + activity destroyed | background → foreground relaunch |
| Hot start | resume from background | Macrobenchmark `StartupMode.HOT` | `XCTApplicationLaunchMetric(waitUntilResponsive:)` relaunch |

Each scenario measured for (a) a minimal "Hello" screen and (b) the realistic home screen, so we separate framework boot cost from first-render cost.

### B. Runtime rendering
- **Long list scroll**: 1,000 and 10,000 rows (text + image). Android: `FrameTimingMetric` (p50/p90/p99 frame time, jank %). iOS: `XCTOSSignpostMetric.scrollingAndDecelerationMetric` (hitch ratio).
- **List mount time**: navigate → 10k-row list first frame.
- **Bulk update**: "update every 10th row" / "replace all rows" (js-framework-benchmark style ops: create 1k, replace 1k, update, swap, remove, clear).
- **Navigation latency**: push detail screen → first frame; back/pop.
- **Text input latency**: keypress → char rendered (controlled input with derived state).

### C. Resource usage
- Memory: PSS/RSS idle after startup, peak during scroll (`dumpsys meminfo`, Macrobenchmark `MemoryUsageMetric`; iOS `XCTMemoryMetric`).
- CPU time during startup and during scroll (`XCTCPUMetric`; Perfetto / `simpleperf` on Android).
- (Optional) energy: iOS Energy Log, Android `batterystats` — low priority, noisy.

### D. Size
- Android: release APK per ABI (arm64-v8a) + AAB download size (`bundletool get-size total`).
- iOS: `.app` size, thinned IPA size (App Store Connect-style report via `xcodebuild -exportArchive` with thinning).
- JS/bytecode payload size (NitroUI Hermes bytecode; Exact plan + TS bundle).
- Native lib breakdown (`libNitroUIRuntime.so`, Exact Rust libs).

### E. Developer experience (measured + qualitative)
- Clean build time and incremental build time (release + debug) per platform.
- Dev reload time (edit → change visible). Exact claims 100 ms p50.
- Setup: prerequisites, number of steps, time to first running app on a clean machine.
- LOC / files needed to implement the same spec.
- Type safety, debugging tools, error messages, test story (Exact has `*.test.contract`).

### F. Ecosystem & maturity (qualitative scorecard)
- Native module story (Nitro modules vs Exact Rust/TS sources), third-party library reuse (Exact: no RN plugins).
- Platform coverage, platform-native look/feel fidelity (Exact Android = custom-drawn Material 3).
- Accessibility (VoiceOver/TalkBack spot check), docs quality, release/stability guarantees.

## 3. Benchmark app spec (identical in both frameworks)

One app per framework, implementing the same spec from shared fixtures (`spec/data/*.json`):

1. **Hello** — a single centered text. Startup baseline.
2. **Feed (home)** — tab bar (2 tabs) + list of N items from bundled JSON (avatar image, title, subtitle). Emits "fully drawn" marker when first rows are visible.
3. **Detail** — pushed from a feed row: larger image, text, a button that toggles state.
4. **Form** — 3 text inputs, live-derived "preview" text, submit button.
5. **Stress** — js-framework-benchmark style table with buttons: create 1k / 10k, update every 10th, swap rows, clear.

Scenario selection at launch via launch argument / intent extra (or separate build flavors if a framework can't read args before first render — to be decided per framework so it doesn't skew startup).

Rules for fairness:
- Release builds only, no dev tooling, same app id style, same bundled assets.
- Idiomatic code in each framework — no hand-tuned tricks unless documented in the framework docs.
- Pin versions: NitroUI npm version, Exact **commit SHA** (git submodule), Xcode/NDK/SDK versions recorded in results.
- Android: report both with and without Baseline Profiles if either framework supports them.

## 4. Methodology

- **Real devices preferred** (simulator/emulator numbers are reported separately and marked as such). Suggested: 1 mid-range Android (e.g. Pixel 6a/7a), 1 low-end Android, 1 iPhone (e.g. iPhone 13/15).
- N = 30 iterations per metric, 2 warmup runs discarded; report p50 / p90 / stddev.
- Between cold runs: force-stop, (Android) `am start -S`, drop page cache where rooted; device idle, charged, airplane mode, fixed brightness, cooled down between suites.
- Interleave A/B runs (NitroUI, Exact, NitroUI, …) to cancel thermal drift.
- Every result file includes: device, OS, framework version/SHA, toolchain versions, git SHA of this repo.

## 5. Repository layout

```
nitroui-vs-exact/
├─ README.md                  # summary + latest results table
├─ PLAN.md                    # this file
├─ docs/METHODOLOGY.md
├─ spec/
│  ├─ APP_SPEC.md             # screen-by-screen spec, test IDs, markers
│  └─ data/items-1k.json, items-10k.json, images/
├─ apps/
│  ├─ nitroui/                # bunx create-nitro-ui  (ios/ + android/ committed)
│  └─ exact/                  # exact new  (app.contract, app.ts, app.json)
├─ vendor/
│  └─ exact/                  # git submodule pinned to SHA
├─ bench/
│  ├─ android/                # Macrobenchmark module + adb scripts (am start -W, gfxinfo, meminfo)
│  ├─ ios/                    # XCUITest perf harness + simctl/log-stream scripts
│  ├─ size/                   # APK/IPA size scripts
│  ├─ build/                  # clean/incremental build timers
│  └─ runner/                 # bun/TS orchestrator → results/*.json
├─ results/<date>-<device>/*.json
├─ report/                    # generates markdown + HTML charts from results/
└─ .github/workflows/         # build + size on CI; perf on self-hosted devices
```

## 6. Phases

1. **Scaffold** — create both apps with the official CLIs, pin versions, add Exact as submodule, verify both run on iOS sim + Android emulator. Write `spec/APP_SPEC.md` + fixtures.
2. **Startup markers** — implement Hello + Feed screens; add TTFD markers (Android `reportFullyDrawn`, iOS `os_signpost`) in both hosts (Exact may need a small host patch → document it).
3. **Startup harness** — Android adb script + Macrobenchmark; iOS XCTest launch metrics. First results for category A + D.
4. **Remaining screens** — Detail, Form, Stress; scroll/navigation/memory benchmarks (B, C).
5. **Build/DX measurements** (E) + qualitative scorecard (F).
6. **Report** — results JSON → README table + HTML report with charts; CI that builds both apps and tracks size on every bump.

## 7. Constraints noted

- NitroUI needs Bun + Apple Silicon Mac (iOS/Android) or x86-64 Linux (Android only); Xcode 27, JDK 17, SDK 36, NDK 29.0.14206865.
- Exact needs Rust (rustup), Bun 1.4.2, Xcode; built from a repo checkout.
- iOS work needs macOS. This cloud container has no KVM, so it can scaffold/build Android but **cannot run emulators or iOS** — measurement runs happen on a local Mac / device lab / macOS CI runners.

## 8. Open questions

1. Platforms: iOS + Android only, or also Exact web/macOS (NitroUI has no equivalent)?
2. Add a control baseline (plain React Native / Expo app with same spec) for context?
3. Which physical devices are available for runs?
4. Scope of v1: startup + size only, or full suite?
5. Where do perf runs execute — local Mac, CI (macOS runners + Android device farm), or both?
