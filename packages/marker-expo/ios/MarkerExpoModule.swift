import Darwin
import ExpoModulesCore
import notify
import os.log
import os.signpost

private let benchLog = OSLog(subsystem: "com.bench.marker", category: "bench")

/// Process start time in ms since the Unix epoch (sysctl KERN_PROC_PID kp_proc.p_starttime).
private let processStartEpochMs: Double = {
  var info = kinfo_proc()
  var size = MemoryLayout<kinfo_proc>.stride
  var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
  guard sysctl(&mib, u_int(mib.count), &info, &size, nil, 0) == 0 else { return 0 }
  let tv = info.kp_proc.p_un.__p_starttime
  return Double(tv.tv_sec) * 1000.0 + Double(tv.tv_usec) / 1000.0
}()

public class MarkerExpoModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MarkerExpo")

    // Synchronous (JSI) so the timestamp is taken at call time.
    Function("mark") { (name: String) in
      var now = timeval()
      gettimeofday(&now, nil)
      let nowEpochMs = Double(now.tv_sec) * 1000.0 + Double(now.tv_usec) / 1000.0
      let sinceStart = nowEpochMs - processStartEpochMs
      let uptimeMs = Double(clock_gettime_nsec_np(CLOCK_UPTIME_RAW)) / 1_000_000.0

      // os_signpost names must be StaticString, so the spec's markers map to literal names.
      switch name {
      case "FullyDrawn": os_signpost(.event, log: benchLog, name: "FullyDrawn")
      case "DetailShown": os_signpost(.event, log: benchLog, name: "DetailShown")
      case "StressDone": os_signpost(.event, log: benchLog, name: "StressDone")
      default: os_signpost(.event, log: benchLog, name: "BenchMark", "%{public}s", name)
      }
      os_log("BENCH_MARK %{public}s %.3f %.3f", log: benchLog, type: .default, name, sinceStart, uptimeMs)
      // Darwin notification (notify.h, part of the Darwin module) so the XCUITest runner can wait on markers.
      notify_post("com.bench.marker.\(name)")
    }
  }
}
