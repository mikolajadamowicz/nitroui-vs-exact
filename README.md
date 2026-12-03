# nitroui-vs-exact

Benchmarks the same apps built with **[NitroUI](https://nitro-ui.com/docs)**, **[Expo Exact](https://github.com/expo/exact)**
and an **Expo / React Native** baseline on iOS and Android: startup, rendering, memory, size and build/DX.

> **Status**: apps, harness and report are in place. Verified so far (in a Linux container, no Mac):
> the `feed` app builds as an arm64 release APK for all three frameworks with the marker modules compiled in,
> the Android harness compiles, and the size suite and report run. **Not yet verified:** iOS builds, the XCUITest
> harness, and every run that needs a simulator or emulator. Those need a Mac (see [`docs/SETUP.md`](docs/SETUP.md)).
> Plan: [`docs/PLAN.md`](docs/PLAN.md).

## Layout

| Path | What |
|---|---|
| `apps/<app>/bench.app.json` | Manifest: framework implementations, ids, scenarios, UI steps |
| `apps/<app>/SPEC.md` | What every implementation must render |
| `apps/<app>/{nitroui,exact,expo}/` | The implementations |
| `apps/feed/data/` | Deterministic shared fixtures (`bun run fixtures`) |
| `vendor/exact/` | Exact checkout (git submodule, pinned) |
| `bench/` | Harness: runner CLI, Android Macrobenchmark, iOS XCUITest, size/build scripts |
| `results/`, `report/` | Raw results per run, and the report generator |

## Apps

- **`hello`**: each framework's starter template. Measures boot cost.
- **`feed`**: feed with 1k rows, detail push, form, and a js-framework-benchmark style stress screen.

## Running

Setup and full commands: [`docs/SETUP.md`](docs/SETUP.md). How each number is measured: [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md).

```bash
bun bench setup-devices -p both
```

```bash
bun bench startup -p both -n 30
```

```bash
bun report
```

Other suites: `scroll`, `stress`, `navigation`, `input`, `size`, `build-time`, `all`. `bun bench help` lists the options.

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
### Environment `37e92ff69686`

```
Host: MacBook Pro (Mac17,9), Apple M5 Pro, 5P+10E cores, 48 GB RAM, macOS 26.7.3 (25G342), power: AC, low power: off, thermal: nominal
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: f9abc80ce435   Environment fingerprint: 37e92ff69686
```

Runs: `2026-12-03-12-47-inv-0431-mikolaj-adamowicz`, `2026-12-03-15-09-inv-0431-mikolaj-adamowicz`, `2026-12-03-16-49-inv-0431-mikolaj-adamowicz`

> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures.

| feed · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| APK size (arm64, release) | 39.52 MB | 29.28 MB | **28.25 MB** | artifact |
| Clean release build | **38.6 s <sub>p90 43.1 s</sub>** | 392.4 s <sub>p90 410.5 s</sub> | 69.0 s <sub>p90 73.5 s</sub> | wall-clock |
| Incremental release build | 4800.2 ms <sub>p90 6458 ms</sub> | 132.1 s <sub>p90 132.8 s</sub> | **3338.8 ms <sub>p90 3371.1 ms</sub>** | wall-clock |

| heavy-list · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Clean release build | **33.9 s <sub>p90 34.9 s</sub>** | 355.2 s <sub>p90 364.8 s</sub> | 67.3 s <sub>p90 67.4 s</sub> | wall-clock |
| Incremental release build | **2242 ms <sub>p90 2261.7 ms</sub>** | 131.1 s <sub>p90 135.5 s</sub> | 3084.3 ms <sub>p90 3111.1 ms</sub> | wall-clock |

| hello · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| APK size (arm64, release) | 39.23 MB | 28.91 MB | **23.11 MB** | artifact |
| Clean release build | **29.7 s <sub>p90 30.6 s</sub>** | 405.5 s <sub>p90 419.2 s</sub> | 48.2 s <sub>p90 49.1 s</sub> | wall-clock |
| Incremental release build | **2169.8 ms <sub>p90 2180.3 ms</sub>** | 141.1 s <sub>p90 143.0 s</sub> | 2896.6 ms <sub>p90 2948 ms</sub> | wall-clock |

| feed · ios | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| IPA size (device, release, zipped) | **5.48 MB** | 11.98 MB | 9.37 MB | artifact |
| Installed .app size | **21.29 MB** | 24.60 MB | 32.65 MB | artifact |
| Clean release build | 250.8 s <sub>p90 257.3 s</sub> | 209.8 s <sub>p90 211.1 s</sub> | **137.3 s <sub>p90 142.2 s</sub>** | wall-clock |
| Incremental release build | **8153.7 ms <sub>p90 8235.4 ms</sub>** | 13.7 s <sub>p90 13.8 s</sub> | 13.9 s <sub>p90 13.9 s</sub> | wall-clock |

| heavy-list · ios | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Clean release build | 231.5 s <sub>p90 239.4 s</sub> | 182.1 s <sub>p90 183.5 s</sub> | **129.1 s <sub>p90 129.9 s</sub>** | wall-clock |
| Incremental release build | **10.2 s <sub>p90 10.4 s</sub>** | 78.1 s <sub>p90 78.2 s</sub> | 16.1 s <sub>p90 16.4 s</sub> | wall-clock |

| hello · ios | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| IPA size (device, release, zipped) | **5.32 MB** | 10.02 MB | 8.52 MB | artifact |
| Installed .app size | 20.69 MB | **20.34 MB** | 29.72 MB | artifact |
| Clean release build | 241.0 s <sub>p90 250.2 s</sub> | 210.3 s <sub>p90 216.6 s</sub> | **109.9 s <sub>p90 111.7 s</sub>** | wall-clock |
| Incremental release build | **9087.4 ms <sub>p90 9283.8 ms</sub>** | 14.0 s <sub>p90 14.3 s</sub> | 12.6 s <sub>p90 13.0 s</sub> | wall-clock |

### Environment `b60294c3a23e`

```
Host: MacBook Pro (Mac17,9), Apple M5 Pro, 5P+10E cores, 48 GB RAM, macOS 26.7.3 (25G342), power: AC, low power: off, thermal: nominal
iOS Simulator: iPhone 18 Pro "bench-iphone", iOS 27.2 (24B8117), Xcode 27.2 (27B52)
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: f9abc80ce435   Environment fingerprint: b60294c3a23e
```

Runs: `2026-12-03-12-20-inv-0431-mikolaj-adamowicz`, `2026-12-03-12-50-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-08-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-19-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-21-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-33-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-46-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-56-inv-0431-mikolaj-adamowicz`, `2026-12-03-14-00-inv-0431-mikolaj-adamowicz`, `2026-12-03-16-16-inv-0431-mikolaj-adamowicz`

> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures.

| feed · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Cold start → first frame (TTID) | 256.5 ms <sub>p90 311.2 ms</sub> | 154.8 ms <sub>p90 220.5 ms</sub> | **145.4 ms <sub>p90 150.7 ms</sub>** | macrobenchmark(full) |
| Cold start → fully drawn (TTFD) | **256.5 ms <sub>p90 311.2 ms</sub>** | 282.7 ms <sub>p90 331 ms</sub> | 311.1 ms <sub>p90 341.2 ms</sub> | macrobenchmark(full) |
| Hot start (TTID) | 34.4 ms <sub>p90 45.6 ms</sub> | **29.2 ms <sub>p90 30 ms</sub>** | 35.5 ms <sub>p90 39.5 ms</sub> | macrobenchmark(full) |
| Memory after start (RSS anon) | **76.3 MB <sub>p90 76.5 MB</sub>** | 86.0 MB <sub>p90 86.1 MB</sub> | 90.2 MB <sub>p90 90.2 MB</sub> | macrobenchmark(full) |
| Scroll: frame CPU time | 2.9 ms <sub>p90 3.9 ms</sub> | — | **2.8 ms <sub>p90 3.7 ms</sub>** | macrobenchmark(full) |
| Scroll: frame overrun | **-12.1 ms <sub>p90 -10.7 ms</sub>** | — | -12.1 ms <sub>p90 -10.1 ms</sub> | macrobenchmark(full) |
| Scroll: peak memory (RSS anon) | **89.4 MB <sub>p90 89.6 MB</sub>** | — | 138.5 MB <sub>p90 140.0 MB</sub> | macrobenchmark(full) |
| Stress: create 1,000 rows | 54 ms <sub>p90 66.6 ms</sub> | — | **53 ms <sub>p90 54 ms</sub>** | uiautomator+marker |
| Stress: create 10,000 rows | 67 ms <sub>p90 84.6 ms</sub> | — | **66 ms <sub>p90 73.8 ms</sub>** | uiautomator+marker |
| Stress: update every 10th | **48 ms <sub>p90 61.2 ms</sub>** | — | 50 ms <sub>p90 50.6 ms</sub> | uiautomator+marker |
| Stress: swap rows | **42 ms <sub>p90 44.4 ms</sub>** | — | 44 ms <sub>p90 45 ms</sub> | uiautomator+marker |
| Stress: clear | 54.5 ms <sub>p90 59.8 ms</sub> | — | **45.5 ms <sub>p90 59.9 ms</sub>** | uiautomator+marker |

| hello · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Cold start → first frame (TTID) | 168.1 ms <sub>p90 192.2 ms</sub> | 146.9 ms <sub>p90 167.9 ms</sub> | **125.3 ms <sub>p90 132.3 ms</sub>** | macrobenchmark(full) |
| Hot start (TTID) | 28 ms <sub>p90 30.5 ms</sub> | 36.6 ms | **27.4 ms <sub>p90 34.4 ms</sub>** | macrobenchmark(full) |
| Memory after start (RSS anon) | **70.2 MB <sub>p90 70.2 MB</sub>** | 72.8 MB <sub>p90 73.0 MB</sub> | 70.2 MB <sub>p90 70.3 MB</sub> | macrobenchmark(full) |

| feed · ios | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Launch → first frame (TTID) | 1604.7 ms <sub>p90 1748 ms</sub> | **1595.9 ms <sub>p90 1633.4 ms</sub>** | 1596.4 ms <sub>p90 1817.1 ms</sub> | xctest |
| Launch → fully drawn (TTFD) | **1818.3 ms <sub>p90 1965.5 ms</sub>** | 1944.2 ms <sub>p90 2166.4 ms</sub> | 2707.7 ms <sub>p90 2871.1 ms</sub> | xctest+marker |
| Resume from background | 324.5 ms <sub>p90 335.3 ms</sub> | 317.2 ms <sub>p90 328.7 ms</sub> | **303.4 ms <sub>p90 310.4 ms</sub>** | xctest |
| Stress: create 1,000 rows | 157.5 ms <sub>p90 168.4 ms</sub> | 147.4 ms <sub>p90 160.2 ms</sub> | **138.6 ms <sub>p90 147.2 ms</sub>** | xcuitest+marker |
| Stress: create 10,000 rows | 165 ms <sub>p90 171.5 ms</sub> | 161.2 ms <sub>p90 163.5 ms</sub> | **137.3 ms <sub>p90 146.2 ms</sub>** | xcuitest+marker |
| Stress: update every 10th | 153.7 ms <sub>p90 170.4 ms</sub> | **142.5 ms <sub>p90 146.5 ms</sub>** | 151.9 ms <sub>p90 156.5 ms</sub> | xcuitest+marker |
| Stress: swap rows | 159.6 ms <sub>p90 169.5 ms</sub> | **141.9 ms <sub>p90 144.3 ms</sub>** | 148.6 ms <sub>p90 154.8 ms</sub> | xcuitest+marker |
| Stress: clear | 268.7 ms <sub>p90 377.4 ms</sub> | **200.8 ms <sub>p90 368.9 ms</sub>** | 254.3 ms <sub>p90 369.6 ms</sub> | xcuitest+marker |

| heavy-list · ios | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Launch → first frame (TTID) | **1558.6 ms <sub>p90 1598.7 ms</sub>** | 1676.1 ms <sub>p90 1700.4 ms</sub> | 1663.1 ms <sub>p90 1968.3 ms</sub> | xctest |
| Launch → fully drawn (TTFD) | **2001.1 ms <sub>p90 2654.7 ms</sub>** | 2236.4 ms <sub>p90 3294 ms</sub> | 2627.2 ms <sub>p90 3031.7 ms</sub> | xctest+marker |
| Resume from background | 305.2 ms <sub>p90 319.8 ms</sub> | **296.6 ms <sub>p90 312.1 ms</sub>** | 370.4 ms <sub>p90 399.4 ms</sub> | xctest |

| hello · ios | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Launch → first frame (TTID) | **1530.4 ms <sub>p90 1590.7 ms</sub>** | 1595.3 ms <sub>p90 1664.8 ms</sub> | 1629.2 ms <sub>p90 1678.5 ms</sub> | xctest |
| Resume from background | 312.5 ms <sub>p90 321 ms</sub> | 321.3 ms <sub>p90 330.8 ms</sub> | **306.6 ms <sub>p90 323.1 ms</sub>** | xctest |

### Environment `3be436c9b7ab`

```
Host: Intel(R) Xeon(R) Processor @ 2.30GHz, 4 cores, 16 GB RAM, linux 6.18.44-fc-v1098
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: 6d67f385396a (dirty)   Environment fingerprint: 3be436c9b7ab
```

Runs: `2026-12-02-linux-container`

> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures.

| feed · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| APK size (arm64, release) | 39.52 MB | 29.22 MB | **28.25 MB** | artifact |

<!-- results:end -->
