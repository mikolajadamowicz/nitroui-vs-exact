package com.bench.macro

import androidx.benchmark.Outputs
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Tap → marker latencies measured by the harness (Macrobenchmark has no custom-metric API for these).
 * Written next to Macrobenchmark's own JSON; Gradle copies both to
 * build/outputs/connected_android_test_additional_output/, where bench/runner reads them.
 */
class LatencyLog(private val name: String) {
  private val samples = linkedMapOf<String, MutableList<Long>>()

  fun add(label: String, ms: Long) {
    samples.getOrPut(label) { mutableListOf() }.add(ms)
  }

  fun write() {
    if (samples.isEmpty()) return
    val json = JSONObject()
    for ((label, values) in samples) json.put(label, JSONArray(values))
    File(Outputs.outputDirectory, "$name-latency.json").writeText(json.toString(2))
  }
}
