// @bench/marker-exact on iOS: apps/feed/SPEC.md "Markers".
// Each mark is an os_signpost event (subsystem com.bench.marker, category bench), an os_log line
// `BENCH_MARK <name> <ms since process start> <uptime ms>`, and a Darwin notification
// `com.bench.marker.<name>` for the XCUITest runner. The send arrives on the main thread
// (ExactPackage: "Every entry is on the main thread"); the clock is read first.
import Darwin
import ExactPackage
import Foundation
import notify
import os.log
import os.signpost

private let benchLog = OSLog(subsystem: "com.bench.marker", category: "bench")

/// Process start in ms since the Unix epoch (sysctl KERN_PROC_PID kp_proc.p_starttime).
private let processStartEpochMs: Double = {
    var info = kinfo_proc()
    var size = MemoryLayout<kinfo_proc>.stride
    var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
    guard sysctl(&mib, u_int(mib.count), &info, &size, nil, 0) == 0 else { return 0 }
    let tv = info.kp_proc.p_un.__p_starttime
    return Double(tv.tv_sec) * 1000.0 + Double(tv.tv_usec) / 1000.0
}()

public final class BenchMarkerModule: ExactPackage {
    let context: ExactPackageContext

    public init(context: ExactPackageContext) { self.context = context }

    public func later(_ name: String, _ args: [String: Any], preferred: Any?, reply: @escaping ([String: Any]) -> Void) {
        guard name == "mark" else { return reply(["error": "NotSupportedError"]) }
        Self.mark(args["name"] as? String ?? "")
        reply([:])
    }

    public func call(_ name: String, _ args: [String: Any]) throws -> [String: Any] {
        guard name == "mark" else { return ["error": "NotSupportedError"] }
        Self.mark(args["name"] as? String ?? "")
        return [:]
    }

    static func mark(_ name: String) {
        var now = timeval()
        gettimeofday(&now, nil)
        let uptimeMs = Double(clock_gettime_nsec_np(CLOCK_UPTIME_RAW)) / 1_000_000.0
        let sinceStart = Double(now.tv_sec) * 1000.0 + Double(now.tv_usec) / 1000.0 - processStartEpochMs

        // os_signpost names are StaticStrings, so the spec's markers map to literal names.
        switch name {
        case "FullyDrawn": os_signpost(.event, log: benchLog, name: "FullyDrawn")
        case "DetailShown": os_signpost(.event, log: benchLog, name: "DetailShown")
        case "StressDone": os_signpost(.event, log: benchLog, name: "StressDone")
        default: os_signpost(.event, log: benchLog, name: "BenchMark", "%{public}s", name)
        }
        os_log("BENCH_MARK %{public}s %.3f %.3f", log: benchLog, type: .default, name, sinceStart, uptimeMs)
        notify_post("com.bench.marker.\(name)")
    }
}
