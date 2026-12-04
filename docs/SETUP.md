# Setup (macOS, Apple Silicon)

All measurements run on a Mac with the iOS Simulator and the Android Emulator.

## Tools

| Tool | Version | Needed by |
|---|---|---|
| Xcode | 27 (with an iOS Simulator runtime) | all iOS builds, harness |
| Bun | 1.4.2 or newer | everything (NitroUI's CLI requires Bun) |
| JDK | 17 or newer | Android builds |
| Android SDK | platform 36, build-tools 36, emulator, platform-tools | Android |
| Android NDK | 29.0.14206865 (NitroUI), CMake 3.22.1, Ninja | NitroUI, Expo |
| Rust | via rustup (the toolchain is pinned in `vendor/exact/rust-toolchain.toml`) | Exact |
| CocoaPods | latest | Expo iOS |
| XcodeGen | latest (`brew install xcodegen`) | iOS harness project |
| ffmpeg | latest (`brew install ffmpeg`) | `verify-markers` |

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
```

```bash
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

## Clone and install

```bash
git clone --recurse-submodules https://github.com/mikolajadamowicz/nitroui-vs-exact.git
```

```bash
cd nitroui-vs-exact && bun install
```

```bash
(cd vendor/exact && bun install && bun scripts/exact.mjs setup)
```

```bash
bun bench install
```

```bash
bun bench validate
```

## Devices

```bash
bun bench setup-devices -p both
```

This creates and boots the AVD `bench-pixel-api36` and the simulator `bench-iphone` (see `bench/runner/devices.ts`).

## Running

```bash
bun bench build -p both
```

```bash
bun bench verify-markers -p both
```

Check its output (and the frame strips in `results/<run>/raw/verify-*`) before trusting startup numbers: every
target should say `ok`. A `MARKER EARLY` or `marker late` means an app's `FullyDrawn` hook needs fixing.

```bash
bun bench startup -p both -n 30
```

```bash
bun bench all -p both -n 30
```

```bash
bun report
```

Results go to `results/<date>-<host>/` (`env.json`, `results.json`, `raw/`). The report is `report/out/index.html`
and the README results section. Commit the results directory to keep the log.

Keep the defaults (`-n 30`, 3 rounds, `--compilation partial`) for results you publish: the report does not rank a
row with fewer than 20 samples. Run on AC power, with Low Power Mode off, other apps closed, and the Mac cooled down between long suites. The runner
records power source, low-power mode and thermal state before and after each platform.
