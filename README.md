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

## Getting started

```bash
git clone --recurse-submodules <this repo>
```
