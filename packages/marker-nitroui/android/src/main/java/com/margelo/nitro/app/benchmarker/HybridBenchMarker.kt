package com.margelo.nitro.app.benchmarker

import android.os.Process
import android.os.SystemClock
import android.os.Trace
import android.util.Log

class HybridBenchMarker : HybridBenchMarkerSpec() {
  override fun mark(name: String) {
    val uptime = SystemClock.uptimeMillis()
    val sinceStart = uptime - Process.getStartUptimeMillis()
    Trace.beginSection("BENCH_$name")
    try {
      if (name == "FullyDrawn" && !reportedFullyDrawn) {
        reportedFullyDrawn = true
        BenchMarkerActivityTracker.currentActivity()?.reportFullyDrawn()
      }
      Log.i(TAG_LOG, "BENCH_MARK $name $sinceStart $uptime")
    } finally {
      Trace.endSection()
    }
  }

  companion object : HybridBenchMarkerSpec.Companion {
    private const val TAG_LOG = "BenchMark"

    @Volatile
    private var reportedFullyDrawn = false

    override fun constructor() = HybridBenchMarker()
  }
}
