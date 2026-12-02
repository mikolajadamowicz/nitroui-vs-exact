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
 * Cold / warm / hot startup of the app in `-e targetPackage`.
 * timeToInitialDisplayMs = first frame (TTID); timeToFullDisplayMs = Activity.reportFullyDrawn(),
 * which the marker module calls on the first `FullyDrawn` marker (TTFD).
 * The `readySteps` (e.g. wait for row-0) run inside the measured block so an iteration only ends
 * when the first screen is really up.
 */
@OptIn(ExperimentalMetricApi::class)
@RunWith(AndroidJUnit4::class)
class StartupBenchmark {
  @get:Rule val rule = MacrobenchmarkRule()

  @Test fun startupCold() = startup(StartupMode.COLD, withMemory = true)
  @Test fun startupWarm() = startup(StartupMode.WARM)
  @Test fun startupHot() = startup(StartupMode.HOT)

  private fun startup(mode: StartupMode, withMemory: Boolean = false) {
    val log = LatencyLog("startup-${mode.name.lowercase()}")
    rule.measureRepeated(
      packageName = Args.targetPackage,
      metrics = listOfNotNull(StartupTimingMetric(), if (withMemory) MemoryUsageMetric(MemoryUsageMetric.Mode.Last) else null),
      compilationMode = Args.compilationMode,
      iterations = Args.iterations,
      startupMode = mode,
      setupBlock = { pressHome() },
    ) {
      startActivityAndWait()
      StepRunner(this, log).run(Args.readySteps)
    }
    log.write()
  }
}
