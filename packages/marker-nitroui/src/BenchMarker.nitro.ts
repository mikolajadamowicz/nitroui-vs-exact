import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/BenchMarker'

/**
 * Benchmark marker sink. See apps/feed/SPEC.md "Markers".
 * Android: Trace section `BENCH_<name>` + logcat `BENCH_MARK <name> <ms since process start> <uptime ms>`
 * (tag `BenchMark`); the first `FullyDrawn` also calls `Activity.reportFullyDrawn()`.
 * iOS: `os_signpost(.event)` (subsystem `com.bench.marker`, category `bench`) + `os_log` line
 * `BENCH_MARK <name> <ms since process start> <uptime ms>` + Darwin notification `com.bench.marker.<name>`.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridBenchMarker' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridBenchMarker' } })
export declare class BenchMarker extends HybridObject {
  public constructor()
  mark(name: string): void
}
