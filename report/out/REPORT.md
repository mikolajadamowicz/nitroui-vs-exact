# Benchmark report

### Environment `b60294c3a23e`

```
Host: MacBook Pro (Mac17,9), Apple M5 Pro, 5P+10E cores, 48 GB RAM, macOS 26.7.3 (25G342), power: AC, low power: off, thermal: nominal
iOS Simulator: iPhone 18 Pro "bench-iphone", iOS 27.2 (24B8117), Xcode 27.2 (27B52)
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: c37e338e5989 (dirty)   Environment fingerprint: b60294c3a23e
```

Runs: `2026-12-03-12-20-inv-0431-mikolaj-adamowicz`, `2026-12-03-12-50-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-08-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-19-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-21-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-33-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-46-inv-0431-mikolaj-adamowicz`, `2026-12-03-13-56-inv-0431-mikolaj-adamowicz`, `2026-12-03-14-00-inv-0431-mikolaj-adamowicz`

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
| Launch → first frame (TTID) | 1541.5 ms <sub>p90 1580.1 ms</sub> | 1549.9 ms <sub>p90 1566.2 ms</sub> | **1509.3 ms <sub>p90 1526.7 ms</sub>** | xctest |
| Launch → fully drawn (TTFD) | **1809.5 ms <sub>p90 2099.6 ms</sub>** | 1905.3 ms <sub>p90 2038.2 ms</sub> | 2561.3 ms <sub>p90 2754.8 ms</sub> | xctest+marker |
| Resume from background | 321.7 ms <sub>p90 333.9 ms</sub> | 317.5 ms <sub>p90 325.4 ms</sub> | **297.8 ms <sub>p90 319.7 ms</sub>** | xctest |
| Stress: create 1,000 rows | 157.5 ms <sub>p90 168.4 ms</sub> | 147.4 ms <sub>p90 160.2 ms</sub> | **138.6 ms <sub>p90 147.2 ms</sub>** | xcuitest+marker |
| Stress: create 10,000 rows | 165 ms <sub>p90 171.5 ms</sub> | 161.2 ms <sub>p90 163.5 ms</sub> | **137.3 ms <sub>p90 146.2 ms</sub>** | xcuitest+marker |
| Stress: update every 10th | 153.7 ms <sub>p90 170.4 ms</sub> | **142.5 ms <sub>p90 146.5 ms</sub>** | 151.9 ms <sub>p90 156.5 ms</sub> | xcuitest+marker |
| Stress: swap rows | 159.6 ms <sub>p90 169.5 ms</sub> | **141.9 ms <sub>p90 144.3 ms</sub>** | 148.6 ms <sub>p90 154.8 ms</sub> | xcuitest+marker |
| Stress: clear | 268.7 ms <sub>p90 377.4 ms</sub> | **200.8 ms <sub>p90 368.9 ms</sub>** | 254.3 ms <sub>p90 369.6 ms</sub> | xcuitest+marker |

| hello · ios | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| Launch → first frame (TTID) | **1495 ms <sub>p90 1514.4 ms</sub>** | 1542.8 ms <sub>p90 1549.4 ms</sub> | 1502.4 ms <sub>p90 1517.3 ms</sub> | xctest |
| Resume from background | 307.7 ms <sub>p90 321.6 ms</sub> | 305.7 ms <sub>p90 320.2 ms</sub> | **285.1 ms <sub>p90 294.8 ms</sub>** | xctest |

### Environment `37e92ff69686`

```
Host: MacBook Pro (Mac17,9), Apple M5 Pro, 5P+10E cores, 48 GB RAM, macOS 26.7.3 (25G342), power: AC, low power: off, thermal: nominal
Frameworks: NitroUI 0.2.1, Exact db40227e4727 (2026-12-02), Expo 58.1.0 / RN 0.88.1
Repo: f40f5c8b0b8a (dirty)   Environment fingerprint: 37e92ff69686
```

Runs: `2026-12-03-12-47-inv-0431-mikolaj-adamowicz`

> Simulator/emulator numbers: compare frameworks with each other, not with real-device figures.

| feed · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| APK size (arm64, release) | 39.52 MB | 29.28 MB | **28.25 MB** | artifact |

| hello · android | NitroUI | Exact | Expo (RN) | method |
|---|---:|---:|---:|---|
| APK size (arm64, release) | 39.23 MB | 28.91 MB | **23.11 MB** | artifact |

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
