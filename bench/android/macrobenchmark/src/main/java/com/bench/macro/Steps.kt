package com.bench.macro

import android.os.SystemClock
import androidx.benchmark.macro.MacrobenchmarkScope
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.UiObject2
import org.json.JSONArray
import org.json.JSONObject

/**
 * Executes the declarative steps from bench.app.json (`scenarioSteps`) with UiAutomator.
 * Accessibility ids are matched as resource-id (with and without the package) or content-description,
 * because frameworks map their test-id prop differently.
 */
class StepRunner(private val scope: MacrobenchmarkScope, private val log: LatencyLog) {
  private val device = scope.device
  private val pkg = scope.packageName

  fun run(steps: JSONArray) {
    for (i in 0 until steps.length()) run(steps.getJSONObject(i))
  }

  private fun run(step: JSONObject) {
    when {
      step.has("tap") -> {
        val id = step.getString("tap")
        val target = find(id)
        val marker = step.optString("waitMarker").ifEmpty { null }
        val before = SystemClock.uptimeMillis()
        target.click()
        if (marker != null) {
          val at = Markers.await(device, marker, since = before)
          log.add("$id->$marker", at - before)
        }
      }
      step.has("fling") -> {
        val list = find(step.getString("fling"))
        list.setGestureMarginPercentage(0.2f)
        val direction = if (step.optString("direction", "down") == "up") Direction.UP else Direction.DOWN
        repeat(step.optInt("times", 1)) {
          list.fling(direction)
          device.waitForIdle()
        }
      }
      step.has("type") -> {
        val field = find(step.getString("type"))
        val text = step.getString("text")
        field.click()
        val before = SystemClock.uptimeMillis()
        // `input text` sends key events one by one, like a user typing, unlike UiObject2.setText.
        device.executeShellCommand("input text ${text.replace(" ", "%s")}")
        val preview = step.optString("waitFor").ifEmpty { null }
        if (preview != null) {
          waitUntil(10_000) { find(preview, 0)?.text?.contains(text.takeLast(8)) == true }
          log.add("type->$preview", SystemClock.uptimeMillis() - before)
        }
      }
      step.has("waitFor") -> find(step.getString("waitFor"))
      step.has("waitMarker") -> Markers.await(device, step.getString("waitMarker"), since = 0)
      step.optBoolean("back") -> device.pressBack()
      step.has("pauseMs") -> Thread.sleep(step.getLong("pauseMs"))
      else -> error("unknown step $step")
    }
  }

  private fun selectors(id: String): List<BySelector> = listOf(By.res(pkg, id), By.res(id), By.desc(id))

  /** Finds a view by accessibility id, polling up to [timeoutMs]; throws when absent (unless timeout is 0). */
  fun find(id: String, timeoutMs: Long = 15_000): UiObject2 {
    val deadline = SystemClock.uptimeMillis() + timeoutMs
    while (true) {
      for (s in selectors(id)) device.findObject(s)?.let { return it }
      if (SystemClock.uptimeMillis() > deadline) error("no view with accessibility id '$id' in $pkg")
      Thread.sleep(20)
    }
  }

  private fun waitUntil(timeoutMs: Long, condition: () -> Boolean) {
    val deadline = SystemClock.uptimeMillis() + timeoutMs
    while (!runCatching(condition).getOrDefault(false)) {
      if (SystemClock.uptimeMillis() > deadline) error("condition timed out after $timeoutMs ms")
      Thread.sleep(10)
    }
  }
}

/** Reads `BENCH_MARK <name> <msSinceStart> <uptimeMs>` lines the apps' marker modules write to logcat. */
object Markers {
  fun clear(device: androidx.test.uiautomator.UiDevice) {
    device.executeShellCommand("logcat -c")
  }

  /** Returns the marker's uptime (ms) for the first occurrence at or after [since]. */
  fun await(device: androidx.test.uiautomator.UiDevice, name: String, since: Long, timeoutMs: Long = 20_000): Long {
    val deadline = SystemClock.uptimeMillis() + timeoutMs
    while (SystemClock.uptimeMillis() < deadline) {
      val out = device.executeShellCommand("logcat -d -s BenchMark:I -v raw")
      for (line in out.lineSequence()) {
        val parts = line.trim().split(Regex("\\s+"))
        if (parts.size >= 4 && parts[0] == "BENCH_MARK" && parts[1] == name) {
          val uptime = parts[3].toDouble().toLong()
          if (uptime >= since) return uptime
        }
      }
      Thread.sleep(16)
    }
    error("marker $name not seen within $timeoutMs ms")
  }
}
