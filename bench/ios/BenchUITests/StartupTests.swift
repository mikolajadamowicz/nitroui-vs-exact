import XCTest

/// Startup of the app in TEST_RUNNER_BENCH_BUNDLE_ID.
/// - testLaunch: XCTApplicationLaunchMetric = launch to first frame (TTID equivalent).
/// - testLaunchResponsive: launch until the app's main thread is responsive.
/// - testFullyDrawn: TTFD. `ttfd` = process start → `FullyDrawn` on the app's own clock (the marker module sends it
///   with the notification), so XCTest's launch handshake is not in it. `ttfdRunner` = this runner's span from just
///   before `launch()` to the notification arriving, kept as a harness diagnostic.
/// - testResume: home → foreground (hot start).
final class StartupTests: XCTestCase {
  override func setUp() { continueAfterFailure = false }

  private var options: XCTMeasureOptions {
    let o = XCTMeasureOptions()
    o.iterationCount = Config.iterations
    return o
  }

  func testLaunch() {
    let app = XCUIApplication(bundleIdentifier: Config.bundleId)
    measure(metrics: [XCTApplicationLaunchMetric()], options: options) {
      let launched = StepRunner.launch(app)
      StepRunner(app: app, test: "launch", since: launched).run(Config.readySteps)
    }
  }

  func testLaunchResponsive() {
    let app = XCUIApplication(bundleIdentifier: Config.bundleId)
    measure(metrics: [XCTApplicationLaunchMetric(waitUntilResponsive: true)], options: options) {
      app.launch()
    }
  }

  func testFullyDrawn() throws {
    guard let marker = Config.fullyDrawnMarker else { throw XCTSkip("app declares no fullyDrawnMarker") }
    let app = XCUIApplication(bundleIdentifier: Config.bundleId)
    MarkerWatcher.shared.observe(marker)
    for _ in 0..<Config.iterations {
      app.terminate()
      let before = uptimeMs()
      app.launch()
      guard let hit = MarkerWatcher.shared.awaitHit(marker, since: before) else { return XCTFail("\(marker) not seen") }
      guard let app = hit.appSinceStart else { return XCTFail("\(marker) carried no app time: rebuild the app with the current marker module") }
      Samples.add("ttfd", app, test: "fullyDrawn")
      Samples.add("ttfdRunner", hit.uptime - before, test: "fullyDrawn")
    }
  }

  func testIdleMemory() {
    // Memory and CPU right after the first screen is up (cold launch each iteration).
    let app = XCUIApplication(bundleIdentifier: Config.bundleId)
    let o = options
    o.invocationOptions = [.manuallyStart, .manuallyStop]
    measure(metrics: [XCTMemoryMetric(application: app), XCTCPUMetric(application: app)], options: o) {
      app.terminate()
      let launched = StepRunner.launch(app)
      StepRunner(app: app, test: "idle", since: launched).run(Config.readySteps)
      startMeasuring()
      Thread.sleep(forTimeInterval: 2)
      stopMeasuring()
    }
  }

  func testResume() {
    let app = XCUIApplication(bundleIdentifier: Config.bundleId)
    // A resume keeps the process, so it sends no new FullyDrawn: every step waits on this launch's.
    let launched = StepRunner.launch(app)
    StepRunner(app: app, test: "resume", since: launched).run(Config.readySteps)
    let o = options
    o.invocationOptions = [.manuallyStart]
    measure(metrics: [XCTClockMetric()], options: o) {
      XCUIDevice.shared.press(.home)
      startMeasuring()
      app.activate()
      StepRunner(app: app, test: "resume", since: launched).run(Config.readySteps)
    }
  }
}
