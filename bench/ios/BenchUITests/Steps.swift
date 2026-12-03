import XCTest

/// Executes the declarative steps from bench.app.json (`scenarioSteps`) with XCUITest.
/// Accessibility ids are matched against accessibilityIdentifier, then label.
struct StepRunner {
  let app: XCUIApplication
  let test: String
  /// Uptime of the launch these steps belong to; a `waitMarker` step only accepts a marker sent after it.
  var since: Double = 0

  /// Launches [app] with every marker its steps wait for already observed (an app can post one before the step that
  /// waits for it runs, e.g. DetailShown after the tap step) and returns the launch uptime to pass as `since`.
  static func launch(_ app: XCUIApplication) -> Double {
    for step in Config.readySteps + Config.steps { if let m = step["waitMarker"] as? String { MarkerWatcher.shared.observe(m) } }
    let before = uptimeMs()
    app.launch()
    return before
  }

  func run(_ steps: [[String: Any]]) {
    for step in steps { run(step) }
  }

  private func run(_ step: [String: Any]) {
    if let id = step["tap"] as? String {
      let target = find(id)
      let marker = step["waitMarker"] as? String
      if let marker { MarkerWatcher.shared.observe(marker) }
      let before = uptimeMs()
      target.tap()
      if let marker {
        guard let at = MarkerWatcher.shared.await(marker, since: before) else { return XCTFail("marker \(marker) not seen after tapping \(id)") }
        Samples.add("\(id)->\(marker)", at - before, test: test)
      }
    } else if let id = step["fling"] as? String {
      let list = find(id)
      let up = (step["direction"] as? String) == "up"
      for _ in 0..<((step["times"] as? Int) ?? 1) {
        if up { list.swipeDown(velocity: .fast) } else { list.swipeUp(velocity: .fast) }
      }
    } else if let id = step["type"] as? String, let text = step["text"] as? String {
      let field = find(id)
      field.tap()
      let before = uptimeMs()
      field.typeText(text)
      if let preview = step["waitFor"] as? String {
        let suffix = String(text.suffix(8))
        let predicate = NSPredicate(format: "label CONTAINS %@ OR value CONTAINS %@", suffix, suffix)
        let element = find(preview)
        let ok = XCTNSPredicateExpectation(predicate: predicate, object: element)
        XCTWaiter().wait(for: [ok], timeout: 10)
        Samples.add("type->\(preview)", uptimeMs() - before, test: test)
      }
    } else if let id = step["waitFor"] as? String {
      _ = find(id)
    } else if let marker = step["waitMarker"] as? String {
      if MarkerWatcher.shared.await(marker, since: since) == nil { XCTFail("marker \(marker) not seen") }
    } else if step["back"] as? Bool == true {
      let back = app.navigationBars.buttons.element(boundBy: 0)
      if back.exists { back.tap() } else {
        // Edge swipe for hosts without a UINavigationBar back button.
        let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.01, dy: 0.5))
        start.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.8, dy: 0.5)))
      }
    } else if let ms = step["pauseMs"] as? Int {
      Thread.sleep(forTimeInterval: Double(ms) / 1000)
    } else {
      XCTFail("unknown step \(step)")
    }
  }

  func find(_ id: String, timeout: TimeInterval = 15) -> XCUIElement {
    let predicate = NSPredicate(format: "identifier == %@ OR label == %@", id, id)
    let element = app.descendants(matching: .any).matching(predicate).firstMatch
    if !element.waitForExistence(timeout: timeout) { XCTFail("no element with accessibility id '\(id)' in \(Config.bundleId)") }
    return element
  }
}
