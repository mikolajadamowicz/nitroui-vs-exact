internal import NitroModules
import Darwin
import Foundation
import notify
import os

final class HybridBenchMarker: HybridBenchMarkerSpec {
  private static let log = OSLog(subsystem: "com.bench.marker", category: "bench")

  /// Process start time (wall clock, seconds since 1970) from sysctl KERN_PROC_PID kp_proc.p_starttime.
  private static let processStart: Double = {
    var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
    var info = kinfo_proc()
    var size = MemoryLayout<kinfo_proc>.stride
    let result = sysctl(&mib, UInt32(mib.count), &info, &size, nil, 0)
    if result != 0 {
      return Date().timeIntervalSince1970
    }
    let start = info.kp_proc.p_starttime
    return Double(start.tv_sec) + Double(start.tv_usec) / 1_000_000
  }()

  func mark(name: String) throws {
    var now = timeval()
    gettimeofday(&now, nil)
    let nowSeconds = Double(now.tv_sec) + Double(now.tv_usec) / 1_000_000
    let sinceStartMs = (nowSeconds - HybridBenchMarker.processStart) * 1_000
    let uptimeMs = Double(clock_gettime_nsec_np(CLOCK_UPTIME_RAW)) / 1_000_000
    let log = HybridBenchMarker.log

    // os_signpost names must be StaticString, so known markers get their own name.
    switch name {
    case "FullyDrawn":
      os_signpost(.event, log: log, name: "FullyDrawn")
    case "DetailShown":
      os_signpost(.event, log: log, name: "DetailShown")
    case "StressDone":
      os_signpost(.event, log: log, name: "StressDone")
    default:
      os_signpost(.event, log: log, name: "BenchMark", "%{public}@", name)
    }

    let line = String(format: "BENCH_MARK %@ %.3f %.3f", name, sinceStartMs, uptimeMs)
    os_log("%{public}@", log: log, type: .default, line)

    // Darwin notification for the XCUITest runner process. Its state carries the time since process start in
    // microseconds, so the runner reads the app's own clock instead of timing from its side of launch().
    let key = "com.bench.marker.\(name)"
    var token: Int32 = 0
    if notify_register_check(key, &token) == UInt32(NOTIFY_STATUS_OK) {
      notify_set_state(token, UInt64(max(0, sinceStartMs) * 1000))
      notify_cancel(token)
    }
    notify_post(key)
  }
}
