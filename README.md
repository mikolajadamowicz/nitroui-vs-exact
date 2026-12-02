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
