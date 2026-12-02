import Foundation

/// Run configuration, passed by bench/runner as TEST_RUNNER_BENCH_* variables (xcodebuild strips the prefix).
enum Config {
  static let env = ProcessInfo.processInfo.environment

  static var bundleId: String {
    guard let id = env["BENCH_BUNDLE_ID"], !id.isEmpty else { fatalError("set TEST_RUNNER_BENCH_BUNDLE_ID") }
    return id
  }
  static var iterations: Int { Int(env["BENCH_ITERATIONS"] ?? "") ?? 10 }
  static var scenario: String { env["BENCH_SCENARIO"] ?? "scenario" }
  static var fullyDrawnMarker: String? { env["BENCH_FULLY_DRAWN_MARKER"].flatMap { $0.isEmpty ? nil : $0 } }
  static var readySteps: [[String: Any]] { decode(env["BENCH_READY_STEPS"]) }
  static var steps: [[String: Any]] { decode(env["BENCH_STEPS"]) }

  /// Steps arrive as URL-safe base64 JSON so they survive the shell and xcodebuild.
  private static func decode(_ value: String?) -> [[String: Any]] {
    guard var b64 = value, !b64.isEmpty else { return [] }
    b64 = b64.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while b64.count % 4 != 0 { b64 += "=" }
    guard let data = Data(base64Encoded: b64),
          let json = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else {
      fatalError("bad steps payload")
    }
    return json
  }
}

/// System-wide uptime in ms, the same clock the apps' marker modules log.
func uptimeMs() -> Double { Double(clock_gettime_nsec_np(CLOCK_UPTIME_RAW)) / 1_000_000 }

/// Samples printed for bench/runner to parse from the xcodebuild log:
/// `BENCH_SAMPLE {"test":"...","label":"...","ms":12.3}`
enum Samples {
  static func add(_ label: String, _ ms: Double, test: String) {
    let line: [String: Any] = ["test": test, "label": label, "ms": (ms * 1000).rounded() / 1000]
    if let data = try? JSONSerialization.data(withJSONObject: line), let text = String(data: data, encoding: .utf8) {
      print("BENCH_SAMPLE \(text)")
    }
  }
}
