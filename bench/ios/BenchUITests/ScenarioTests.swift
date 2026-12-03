import XCTest

/// Runs one manifest scenario (TEST_RUNNER_BENCH_SCENARIO / BENCH_STEPS) from a fresh launch each iteration.
/// Metrics: wall clock, memory (peak physical), CPU, and UIKit's scroll hitch metrics for any scroll views.
final class ScenarioTests: XCTestCase {
  override func setUp() { continueAfterFailure = false }

  func testScenario() {
    let app = XCUIApplication(bundleIdentifier: Config.bundleId)
    let options = XCTMeasureOptions()
    options.iterationCount = Config.iterations
    options.invocationOptions = [.manuallyStart]
    let metrics: [XCTMetric] = [
      XCTClockMetric(),
      XCTMemoryMetric(application: app),
      XCTCPUMetric(application: app),
      XCTOSSignpostMetric.scrollDecelerationMetric,
      XCTOSSignpostMetric.scrollDraggingMetric,
    ]
    measure(metrics: metrics, options: options) {
      app.terminate()
      let launched = StepRunner.launch(app)
      StepRunner(app: app, test: Config.scenario, since: launched).run(Config.readySteps)
      startMeasuring()
      StepRunner(app: app, test: Config.scenario).run(Config.steps)
    }
  }
}
