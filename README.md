# nitroui-vs-exact

Benchmarks the same apps built with **[NitroUI](https://nitro-ui.com/docs)**, **[Expo Exact](https://github.com/expo/exact)**
and an **Expo / React Native** baseline on iOS and Android: startup, rendering, memory, size and build/DX.

> **Status**: methodology v2 (see [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md)): TTFD is the headline, iOS TTFD is
> measured on the app's clock from process start, `hello` has a `FullyDrawn` marker, Android uses partial compilation,
> Exact's build-time bake is a labelled `exact-baked` variant, and every number carries a 95% interval with ties called
> as ties. Results measured before v2 are kept under "Older runs" and are not comparable. **Needs a Mac run:** the v2
> iOS Swift changes and the new `verify-markers` suite have not run yet.

## Layout

| Path | What |
|---|---|
| `apps/<app>/bench.app.json` | Manifest: framework implementations, ids, scenarios, UI steps |
| `apps/<app>/SPEC.md` | What every implementation must render |
| `apps/<app>/{nitroui,exact,expo}/` | The implementations |
| `apps/<app>/exact-baked/` | Generated variants (`tools/make-variants.ts`, git-ignored) |
| `apps/feed/data/` | Deterministic shared fixtures (`bun run fixtures`) |
| `vendor/exact/` | Exact checkout (git submodule, pinned) |
| `bench/` | Harness: runner CLI, Android Macrobenchmark, iOS XCUITest, size/build scripts |
| `results/`, `report/` | Raw results per run, and the report generator |

## Apps

- **`hello`**: each framework's starter template. Measures boot cost.
- **`feed`**: feed with 1k rows, detail push, form, and a js-framework-benchmark style stress screen.
- **`heavy-list`**: chat feed of 10,000 rich messages, ported from Exact's own heavy-list benchmark.

## Running

Setup and full commands: [`docs/SETUP.md`](docs/SETUP.md). How each number is measured: [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md).

```bash
bun bench setup-devices -p both
```

```bash
bun bench verify-markers -p both
```

```bash
bun bench startup -p both -n 30
```

```bash
bun report
```

`verify-markers` (needs `ffmpeg`) checks that each app's `FullyDrawn` fires when its content is on screen; run it after
changing an app or a marker. Other suites: `scroll`, `stress`, `navigation`, `input`, `size`, `build-time`, `all`.
`bun bench help` lists the options.

## Adding an app

```bash
bun bench new-app <name>
```

This writes `apps/<name>/bench.app.json` and `SPEC.md`, and prints the commands that create each framework's
implementation. The harness reads ids and UI steps from the manifest, so a new app needs no harness code.

## Results

Every run records the Mac, simulator and emulator it ran on (see `results/<run>/env.json`).
Tables group runs by environment and never mix two.

<!-- results:start -->
_No results under methodology v2 yet (see docs/METHODOLOGY.md). Run `bun bench startup -p both` on a Mac, then `bun report`._

¹ Not comparable across frameworks: NitroUI keeps the splash screen until React has rendered, so its first frame already has content; Expo and Exact draw a first frame without it. Compare TTFD.

² Includes XCTest's launch handshake (about 1.5 s on the Simulator, the same for every framework).

³ `bun bench verify-markers`: a marker more than 2 frames before the screen settles fires early, more than 3 after fires late. iOS recordings include the system launch animation.

<details><summary>Older runs (methodology v1: not comparable with the tables above)</summary>

Measured before iOS TTFD used the app's clock, hello had a FullyDrawn marker, Android used partial compilation and Exact variants existed. Kept for the record.

### Environment `37e92ff69686`

```
Host: MacBook Pro (Mac17,9), Apple M5 Pro, 5P+10E cores, 48 GB RAM, macOS 26.7.3 (25G342), power: AC, low power: off, thermal: nominal
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: f9abc80ce435   Environment fingerprint: 37e92ff69686
```

Runs: `2026-12-03-12-47-inv-0431-mikolaj-adamowicz`, `2026-12-03-15-09-inv-0431-mikolaj-adamowicz`, `2026-12-03-16-49-inv-0431-mikolaj-adamowicz`

> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures. **Bold**: lowest, or not distinguishable from the lowest (95% interval of the difference includes 0, or the gap is under one frame).

| feed · android | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| APK size (arm64, release) | 39.52 MB | 29.28 MB | **28.25 MB** | Expo (RN) lower | artifact |
| Clean release build | **38.6 s** <sub>p90 43.1 s · n=2</sub> | 392.4 s <sub>p90 410.5 s · n=2</sub> | 69.0 s <sub>p90 73.5 s · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |
| Incremental release build | 4800.2 ms <sub>p90 6458 ms · n=2</sub> | 132.1 s <sub>p90 132.8 s · n=2</sub> | **3338.8 ms** <sub>p90 3371.1 ms · n=2</sub> | Expo (RN) lower (indicative, n=2) | wall-clock |

| heavy-list · android | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| Clean release build | **33.9 s** <sub>p90 34.9 s · n=2</sub> | 355.2 s <sub>p90 364.8 s · n=2</sub> | 67.3 s <sub>p90 67.4 s · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |
| Incremental release build | **2242 ms** <sub>p90 2261.7 ms · n=2</sub> | 131.1 s <sub>p90 135.5 s · n=2</sub> | 3084.3 ms <sub>p90 3111.1 ms · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |

| hello · android | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| APK size (arm64, release) | 39.23 MB | 28.91 MB | **23.11 MB** | Expo (RN) lower | artifact |
| Clean release build | **29.7 s** <sub>p90 30.6 s · n=2</sub> | 405.5 s <sub>p90 419.2 s · n=2</sub> | 48.2 s <sub>p90 49.1 s · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |
| Incremental release build | **2169.8 ms** <sub>p90 2180.3 ms · n=2</sub> | 141.1 s <sub>p90 143.0 s · n=2</sub> | 2896.6 ms <sub>p90 2948 ms · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |

| feed · ios | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| IPA size (device, release, zipped) | **5.48 MB** | 11.98 MB | 9.37 MB | NitroUI lower | artifact |
| Installed .app size | **21.29 MB** | 24.60 MB | 32.65 MB | NitroUI lower | artifact |
| Clean release build | 250.8 s <sub>p90 257.3 s · n=2</sub> | 209.8 s <sub>p90 211.1 s · n=2</sub> | **137.3 s** <sub>p90 142.2 s · n=2</sub> | Expo (RN) lower (indicative, n=2) | wall-clock |
| Incremental release build | **8153.7 ms** <sub>p90 8235.4 ms · n=2</sub> | 13.7 s <sub>p90 13.8 s · n=2</sub> | 13.9 s <sub>p90 13.9 s · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |

| heavy-list · ios | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| Clean release build | 231.5 s <sub>p90 239.4 s · n=2</sub> | 182.1 s <sub>p90 183.5 s · n=2</sub> | **129.1 s** <sub>p90 129.9 s · n=2</sub> | Expo (RN) lower (indicative, n=2) | wall-clock |
| Incremental release build | **10.2 s** <sub>p90 10.4 s · n=2</sub> | 78.1 s <sub>p90 78.2 s · n=2</sub> | 16.1 s <sub>p90 16.4 s · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |

| hello · ios | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| IPA size (device, release, zipped) | **5.32 MB** | 10.02 MB | 8.52 MB | NitroUI lower | artifact |
| Installed .app size | 20.69 MB | **20.34 MB** | 29.72 MB | Exact lower | artifact |
| Clean release build | 241.0 s <sub>p90 250.2 s · n=2</sub> | 210.3 s <sub>p90 216.6 s · n=2</sub> | **109.9 s** <sub>p90 111.7 s · n=2</sub> | Expo (RN) lower (indicative, n=2) | wall-clock |
| Incremental release build | **9087.4 ms** <sub>p90 9283.8 ms · n=2</sub> | 14.0 s <sub>p90 14.3 s · n=2</sub> | 12.6 s <sub>p90 13.0 s · n=2</sub> | NitroUI lower (indicative, n=2) | wall-clock |

### Environment `b60294c3a23e`

```
Host: MacBook Pro (Mac17,9), Apple M5 Pro, 5P+10E cores, 48 GB RAM, macOS 26.7.3 (25G342), power: AC, low power: off, thermal: nominal
iOS Simulator: iPhone 18 Pro "bench-iphone", iOS 27.2 (24B8117), Xcode 27.2 (27B52)
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: f9abc80ce435   Environment fingerprint: b60294c3a23e
```

Runs: `2026-12-03-12-20-inv-0431-mikolaj-adamowicz`, `2026-12-03-12-50-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-08-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-19-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-21-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-33-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-46-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-56-inv-0431-mikolaj-adamowicz`, `2026-12-03-14-00-inv-0431-mikolaj-adamowicz`, `2026-12-03-16-16-inv-0431-mikolaj-adamowicz`

> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures. **Bold**: lowest, or not distinguishable from the lowest (95% interval of the difference includes 0, or the gap is under one frame).


<details><summary>feed · android: diagnostics (not ranked)</summary>

| diagnostic | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Cold start → fully drawn (TTFD) [macrobenchmark(full)] | 256.5 ms <sub>p90 311.2 ms · n=10</sub> | 282.7 ms <sub>p90 331 ms · n=10</sub> | 311.1 ms <sub>p90 341.2 ms · n=10</sub> | macrobenchmark(full) |
| Hot start (TTID) [macrobenchmark(full)] | 34.4 ms <sub>p90 45.6 ms · n=5</sub> | 29.2 ms <sub>p90 30 ms · n=3</sub> | 35.5 ms <sub>p90 39.5 ms · n=6</sub> | macrobenchmark(full) |
| Memory after start (RSS anon) [macrobenchmark(full)] | 76.3 MB <sub>p90 76.5 MB · n=10</sub> | 86.0 MB <sub>p90 86.1 MB · n=10</sub> | 90.2 MB <sub>p90 90.2 MB · n=10</sub> | macrobenchmark(full) |
| Scroll: frame CPU time [macrobenchmark(full)] | 2.9 ms <sub>p90 3.9 ms · n=14458</sub> | — | 2.8 ms <sub>p90 3.7 ms · n=16487</sub> | macrobenchmark(full) |
| Scroll: frame overrun [macrobenchmark(full)] | -12.1 ms <sub>p90 -10.7 ms · n=14458</sub> | — | -12.1 ms <sub>p90 -10.1 ms · n=16487</sub> | macrobenchmark(full) |
| Scroll: peak memory (RSS anon) [macrobenchmark(full)] | 89.4 MB <sub>p90 89.6 MB · n=5</sub> | — | 138.5 MB <sub>p90 140.0 MB · n=5</sub> | macrobenchmark(full) |
| Stress: create 1,000 rows [uiautomator+marker] | 54 ms <sub>p90 66.6 ms · n=5</sub> | — | 53 ms <sub>p90 54 ms · n=5</sub> | uiautomator+marker |
| Stress: create 10,000 rows [uiautomator+marker] | 67 ms <sub>p90 84.6 ms · n=5</sub> | — | 66 ms <sub>p90 73.8 ms · n=5</sub> | uiautomator+marker |
| Stress: update every 10th [uiautomator+marker] | 48 ms <sub>p90 61.2 ms · n=5</sub> | — | 50 ms <sub>p90 50.6 ms · n=5</sub> | uiautomator+marker |
| Stress: swap rows [uiautomator+marker] | 42 ms <sub>p90 44.4 ms · n=5</sub> | — | 44 ms <sub>p90 45 ms · n=5</sub> | uiautomator+marker |
| Stress: clear [uiautomator+marker] | 54.5 ms <sub>p90 59.8 ms · n=10</sub> | — | 45.5 ms <sub>p90 59.9 ms · n=10</sub> | uiautomator+marker |
| Cold start → first frame (TTID)¹ | 256.5 ms <sub>p90 311.2 ms · n=10</sub> | 154.8 ms <sub>p90 220.5 ms · n=10</sub> | 145.4 ms <sub>p90 150.7 ms · n=10</sub> | macrobenchmark(full) |

</details>


<details><summary>hello · android: diagnostics (not ranked)</summary>

| diagnostic | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Hot start (TTID) [macrobenchmark(full)] | 28 ms <sub>p90 30.5 ms · n=2</sub> | 36.6 ms | 27.4 ms <sub>p90 34.4 ms · n=2</sub> | macrobenchmark(full) |
| Memory after start (RSS anon) [macrobenchmark(full)] | 70.2 MB <sub>p90 70.2 MB · n=10</sub> | 72.8 MB <sub>p90 73.0 MB · n=10</sub> | 70.2 MB <sub>p90 70.3 MB · n=10</sub> | macrobenchmark(full) |
| Cold start → first frame (TTID)¹ | 168.1 ms <sub>p90 192.2 ms · n=10</sub> | 146.9 ms <sub>p90 167.9 ms · n=10</sub> | 125.3 ms <sub>p90 132.3 ms · n=10</sub> | macrobenchmark(full) |

</details>

| feed · ios | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| Resume from background | 324.5 ms <sub>p90 335.3 ms · n=10</sub> | 317.2 ms <sub>p90 328.7 ms · n=10</sub> | 303.4 ms <sub>p90 310.4 ms · n=10</sub> | not ranked (n < 20) | xctest |

<details><summary>feed · ios: diagnostics (not ranked)</summary>

| diagnostic | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Process start → fully drawn (TTFD, app clock) [xctest+marker] | 1818.3 ms <sub>p90 1965.5 ms · n=10</sub> | 1944.2 ms <sub>p90 2166.4 ms · n=10</sub> | 2707.7 ms <sub>p90 2871.1 ms · n=10</sub> | xctest+marker |
| Stress: create 1,000 rows [xcuitest+marker] | 157.5 ms <sub>p90 168.4 ms · n=4</sub> | 147.4 ms <sub>p90 160.2 ms · n=4</sub> | 138.6 ms <sub>p90 147.2 ms · n=4</sub> | xcuitest+marker |
| Stress: create 10,000 rows [xcuitest+marker] | 165 ms <sub>p90 171.5 ms · n=4</sub> | 161.2 ms <sub>p90 163.5 ms · n=4</sub> | 137.3 ms <sub>p90 146.2 ms · n=4</sub> | xcuitest+marker |
| Stress: update every 10th [xcuitest+marker] | 153.7 ms <sub>p90 170.4 ms · n=4</sub> | 142.5 ms <sub>p90 146.5 ms · n=4</sub> | 151.9 ms <sub>p90 156.5 ms · n=4</sub> | xcuitest+marker |
| Stress: swap rows [xcuitest+marker] | 159.6 ms <sub>p90 169.5 ms · n=4</sub> | 141.9 ms <sub>p90 144.3 ms · n=4</sub> | 148.6 ms <sub>p90 154.8 ms · n=4</sub> | xcuitest+marker |
| Stress: clear [xcuitest+marker] | 268.7 ms <sub>p90 377.4 ms · n=8</sub> | 200.8 ms <sub>p90 368.9 ms · n=8</sub> | 254.3 ms <sub>p90 369.6 ms · n=8</sub> | xcuitest+marker |
| XCTest launch metric (TTID)² | 1604.7 ms <sub>p90 1748 ms · n=10</sub> | 1595.9 ms <sub>p90 1633.4 ms · n=10</sub> | 1596.4 ms <sub>p90 1817.1 ms · n=10</sub> | xctest |
| XCTest launch until responsive² | 1877.3 ms <sub>p90 2066.1 ms · n=10</sub> | 2007.3 ms <sub>p90 2161 ms · n=10</sub> | 1882 ms <sub>p90 2077.4 ms · n=10</sub> | xctest |

</details>

| heavy-list · ios | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| Resume from background | 305.2 ms <sub>p90 319.8 ms · n=10</sub> | 296.6 ms <sub>p90 312.1 ms · n=10</sub> | 370.4 ms <sub>p90 399.4 ms · n=10</sub> | not ranked (n < 20) | xctest |

<details><summary>heavy-list · ios: diagnostics (not ranked)</summary>

| diagnostic | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Process start → fully drawn (TTFD, app clock) [xctest+marker] | 2001.1 ms <sub>p90 2654.7 ms · n=10</sub> | 2236.4 ms <sub>p90 3294 ms · n=10</sub> | 2627.2 ms <sub>p90 3031.7 ms · n=10</sub> | xctest+marker |
| XCTest launch metric (TTID)² | 1558.6 ms <sub>p90 1598.7 ms · n=10</sub> | 1676.1 ms <sub>p90 1700.4 ms · n=10</sub> | 1663.1 ms <sub>p90 1968.3 ms · n=10</sub> | xctest |
| XCTest launch until responsive² | 1975.7 ms <sub>p90 2059.3 ms · n=10</sub> | 1978 ms <sub>p90 2027 ms · n=10</sub> | 1860.8 ms <sub>p90 1936.5 ms · n=10</sub> | xctest |

</details>

| hello · ios | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| Resume from background | 312.5 ms <sub>p90 321 ms · n=10</sub> | 321.3 ms <sub>p90 330.8 ms · n=10</sub> | 306.6 ms <sub>p90 323.1 ms · n=10</sub> | not ranked (n < 20) | xctest |

<details><summary>hello · ios: diagnostics (not ranked)</summary>

| diagnostic | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| XCTest launch metric (TTID)² | 1530.4 ms <sub>p90 1590.7 ms · n=10</sub> | 1595.3 ms <sub>p90 1664.8 ms · n=10</sub> | 1629.2 ms <sub>p90 1678.5 ms · n=10</sub> | xctest |
| XCTest launch until responsive² | 1804.6 ms <sub>p90 1923 ms · n=10</sub> | 1862 ms <sub>p90 1899.1 ms · n=10</sub> | 1704 ms <sub>p90 1782.8 ms · n=10</sub> | xctest |

</details>

### Environment `3be436c9b7ab`

```
Host: Intel(R) Xeon(R) Processor @ 2.30GHz, 4 cores, 16 GB RAM, linux 6.18.44-fc-v1098
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: 6d67f385396a (dirty)   Environment fingerprint: 3be436c9b7ab
```

Runs: `2026-12-02-linux-container`

> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures. **Bold**: lowest, or not distinguishable from the lowest (95% interval of the difference includes 0, or the gap is under one frame).

| feed · android | NitroUI | Exact | Expo (RN) | verdict | method |
|---|---:|---:|---:|---|---|
| APK size (arm64, release) | 39.52 MB | 29.22 MB | **28.25 MB** | Expo (RN) lower | artifact |

</details>

<!-- results:end -->
