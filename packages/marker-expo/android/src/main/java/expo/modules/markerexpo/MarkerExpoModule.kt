package expo.modules.markerexpo

import android.os.Process
import android.os.SystemClock
import android.os.Trace
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicBoolean

class MarkerExpoModule : Module() {
  private val reportedFullyDrawn = AtomicBoolean(false)

  override fun definition() = ModuleDefinition {
    Name("MarkerExpo")

    // Synchronous (JSI) so the timestamp is taken at call time, not after a bridge/queue hop.
    Function("mark") { name: String ->
      val uptime = SystemClock.uptimeMillis()
      val sinceStart = uptime - Process.getStartUptimeMillis()
      Trace.beginSection("BENCH_$name")
      try {
        Log.i(TAG, "BENCH_MARK $name $sinceStart $uptime")
        if (name == "FullyDrawn" && reportedFullyDrawn.compareAndSet(false, true)) {
          appContext.currentActivity?.reportFullyDrawn()
        }
      } finally {
        Trace.endSection()
      }
    }
  }

  companion object {
    private const val TAG = "BenchMark"
  }
}
