package com.bench.macro

import androidx.benchmark.macro.ExperimentalMetricApi
import androidx.benchmark.macro.FrameTimingMetric
import androidx.benchmark.macro.MemoryUsageMetric
import androidx.benchmark.macro.junit4.MacrobenchmarkRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Runs one manifest scenario (`-e scenario <name> -e steps <base64 json>`) from a fresh process each iteration.
 * Frame timing (frameDurationCpuMs, frameOverrunMs, frameCount) and peak memory cover only the measured steps;
 * tap → marker latencies are written by LatencyLog.
 */
@OptIn(ExperimentalMetricApi::class)
@RunWith(AndroidJUnit4::class)
class ScenarioBenchmark {
  @get:Rule val rule = MacrobenchmarkRule()

  @Test fun scenario() {
    val log = LatencyLog(Args.scenario)
    rule.measureRepeated(
      packageName = Args.targetPackage,
      metrics = listOf(FrameTimingMetric(), MemoryUsageMetric(MemoryUsageMetric.Mode.Max)),
      compilationMode = Args.compilationMode,
      iterations = Args.iterations,
      startupMode = null,
      setupBlock = {
        killProcess()
        Markers.clear(device)
        startActivityAndWait()
        StepRunner(this, LatencyLog("ignored")).run(Args.readySteps)
      },
    ) {
      StepRunner(this, log).run(Args.steps)
    }
    log.write()
  }
}
