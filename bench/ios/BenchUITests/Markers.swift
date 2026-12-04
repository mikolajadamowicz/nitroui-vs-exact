import Foundation
import notify

/// When a marker arrived, on two clocks.
struct MarkerHit {
  /// Runner uptime (CLOCK_UPTIME_RAW, ms) when the notification was delivered here.
  let uptime: Double
  /// The app's own time from process start to the mark (ms), carried in the notification's state; nil if the
  /// app's marker module does not set it.
  let appSinceStart: Double?
}

/// Waits for `com.bench.marker.<name>` Darwin notifications posted by the apps' marker modules.
/// Darwin notifications cross process boundaries, so the UI test runner can observe the app under test.
final class MarkerWatcher: @unchecked Sendable {
  static let shared = MarkerWatcher()
  private let lock = NSLock()
  private var seen: [String: [MarkerHit]] = [:]
  private var tokens: [String: Int32] = [:]

  /// Start observing a marker (call before the action that triggers it).
  func observe(_ name: String) {
    lock.lock(); defer { lock.unlock() }
    guard tokens[name] == nil else { return }
    let key = "com.bench.marker.\(name)"
    // A check token reads the state the app set with the post (notify_get_state).
    var token: Int32 = 0
    tokens[name] = notify_register_check(key, &token) == UInt32(NOTIFY_STATUS_OK) ? token : -1
    let center = CFNotificationCenterGetDarwinNotifyCenter()
    CFNotificationCenterAddObserver(center, nil, { _, _, cfName, _, _ in
      guard let raw = cfName?.rawValue as String? else { return }
      MarkerWatcher.shared.record(String(raw.dropFirst("com.bench.marker.".count)))
    }, key as CFString, nil, .deliverImmediately)
  }

  private func record(_ name: String) {
    let now = uptimeMs()
    lock.lock(); defer { lock.unlock() }
    var app: Double?
    if let token = tokens[name], token >= 0 {
      var state: UInt64 = 0
      if notify_get_state(token, &state) == UInt32(NOTIFY_STATUS_OK), state > 0 { app = Double(state) / 1000 }
    }
    seen[name, default: []].append(MarkerHit(uptime: now, appSinceStart: app))
  }

  /// The first [name] hit at or after runner uptime [since]; nil after [timeout] seconds.
  func awaitHit(_ name: String, since: Double, timeout: TimeInterval = 20) -> MarkerHit? {
    observe(name)
    let deadline = Date().addingTimeInterval(timeout)
    while Date() < deadline {
      lock.lock(); let hit = seen[name]?.first { $0.uptime >= since }; lock.unlock()
      if let hit { return hit }
      // Let the run loop deliver notifications.
      RunLoop.current.run(until: Date().addingTimeInterval(0.005))
    }
    return nil
  }

  /// Runner uptime at which [name] was first seen at or after [since]; nil after [timeout] seconds.
  func await(_ name: String, since: Double, timeout: TimeInterval = 20) -> Double? {
    awaitHit(name, since: since, timeout: timeout)?.uptime
  }
}
