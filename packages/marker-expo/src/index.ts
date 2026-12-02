import { requireNativeModule } from 'expo';

type MarkerExpoNative = {
  mark(name: string): void;
};

const Native = requireNativeModule<MarkerExpoNative>('MarkerExpo');

/**
 * Emit a benchmark marker (synchronous JSI call, so the native timestamp is taken immediately).
 * Android: Trace section + logcat `BENCH_MARK <name> <ms>` (tag BenchMark); first `FullyDrawn` also calls
 * `Activity.reportFullyDrawn()`. iOS: os_signpost(.event) (subsystem com.bench.marker, category bench) + os_log line.
 */
export function mark(name: string): void {
  Native.mark(name);
}
