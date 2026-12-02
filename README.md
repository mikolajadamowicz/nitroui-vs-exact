# nitroui-vs-exact

Benchmarks the same apps built with **[NitroUI](https://nitro-ui.com/docs)**, **[Expo Exact](https://github.com/expo/exact)**
and an **Expo / React Native** baseline on iOS and Android: startup, rendering, memory, size and build/DX.

> Status: work in progress. See [`docs/PLAN.md`](docs/PLAN.md) for the full plan.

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
_No results yet. Run `bun bench startup -p both` on a Mac, then `bun report`._

<!-- results:end -->
