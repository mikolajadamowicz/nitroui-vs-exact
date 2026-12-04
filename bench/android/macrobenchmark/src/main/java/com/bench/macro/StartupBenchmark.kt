package com.bench.macro

import androidx.benchmark.macro.ExperimentalMetricApi
import androidx.benchmark.macro.MemoryUsageMetric
import androidx.benchmark.macro.StartupMode
import androidx.benchmark.macro.StartupTimingMetric
import androidx.benchmark.macro.junit4.MacrobenchmarkRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Cold / hot startup of the app in `-e targetPackage`. No warm start: it recreates the Activity in a live
 * process, which NitroUI 0.2.1 does not support ("one Activity per process"), so no framework runs it.
 * timeToInitialDisplayMs = first frame (TTID); timeToFullDisplayMs = Activity.reportFullyDrawn(),
 * which the marker module calls on the first `FullyDrawn` marker (TTFD).
 * The `readySteps` (e.g. wait for row-0) run inside the measured block of a cold start so an iteration only ends
 * when the first screen is really up. A hot start resumes a screen that is already drawn and sends no new marker,
 * so it runs no ready steps: its TTID is the whole measurement.
 */
@OptIn(ExperimentalMetricApi::class)
@RunWith(AndroidJUnit4::class)
class StartupBenchmark {
  @get:Rule val rule = MacrobenchmarkRule()

  @Test fun startupCold() = startup(StartupMode.COLD, withMemory = true)
  @Test fun startupHot() = startup(StartupMode.HOT)

  private fun startup(mode: StartupMode, withMemory: Boolean = false) {
    val log = LatencyLog("startup-${mode.name.lowercase()}")
    rule.measureRepeated(
      packageName = Args.targetPackage,
      metrics = listOfNotNull(StartupTimingMetric(), if (withMemory) MemoryUsageMetric(MemoryUsageMetric.Mode.Last) else null),
      compilationMode = Args.compilationMode,
      iterations = Args.iterations,
      startupMode = mode,
      setupBlock = {
        pressHome()
        // A cold launch must wait for its own FullyDrawn, not the last one's. A hot start sends none (same process).
        if (mode == StartupMode.COLD) Markers.clear(device)
      },
    ) {
      startActivityAndWait()
      if (mode == StartupMode.COLD) {
        StepRunner(this, log).run(Args.readySteps)
        // TTFD ends at the first frame after reportFullyDrawn(), read from the trace. The marker reaches logcat about
        // when that frame is due, so keep the trace open a few frames longer; the measured values do not include this.
        Thread.sleep(100)
      }
    }
    log.write()
  }
}
