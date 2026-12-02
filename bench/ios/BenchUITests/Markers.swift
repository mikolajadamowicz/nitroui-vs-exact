import Foundation

/// Waits for `com.bench.marker.<name>` Darwin notifications posted by the apps' marker modules.
/// Darwin notifications cross process boundaries, so the UI test runner can observe the app under test.
final class MarkerWatcher: @unchecked Sendable {
  static let shared = MarkerWatcher()
  private let lock = NSLock()
  private var seen: [String: [Double]] = [:]
  private var observed = Set<String>()

  /// Start observing a marker (call before the action that triggers it).
  func observe(_ name: String) {
    lock.lock(); defer { lock.unlock() }
    guard !observed.contains(name) else { return }
    observed.insert(name)
    let center = CFNotificationCenterGetDarwinNotifyCenter()
    CFNotificationCenterAddObserver(center, nil, { _, _, cfName, _, _ in
      guard let raw = cfName?.rawValue as String? else { return }
      MarkerWatcher.shared.record(String(raw.dropFirst("com.bench.marker.".count)))
    }, "com.bench.marker.\(name)" as CFString, nil, .deliverImmediately)
  }

  private func record(_ name: String) {
    let now = uptimeMs()
    lock.lock(); seen[name, default: []].append(now); lock.unlock()
  }

  /// Returns the uptime at which [name] was first seen at or after [since]; fails after [timeout] seconds.
  func await(_ name: String, since: Double, timeout: TimeInterval = 20) -> Double? {
    observe(name)
    let deadline = Date().addingTimeInterval(timeout)
    while Date() < deadline {
      lock.lock(); let hit = seen[name]?.first { $0 >= since }; lock.unlock()
      if let hit { return hit }
      // Let the run loop deliver notifications.
      RunLoop.current.run(until: Date().addingTimeInterval(0.005))
    }
    return nil
  }
}
