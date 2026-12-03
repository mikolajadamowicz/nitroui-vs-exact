// @bench/marker-exact on Android: apps/feed/SPEC.md "Markers".
// Each mark is a Trace section `BENCH_<name>` and a logcat line (tag BenchMark)
// `BENCH_MARK <name> <ms since process start> <uptime ms>`; the first FullyDrawn also calls
// Activity.reportFullyDrawn(). The clock is read first, on the thread the runner calls from.
package bench.marker

import android.os.Process
import android.os.SystemClock
import android.os.Trace
import android.util.Log
import dev.exact.canvas.ExactExtension
import dev.exact.canvas.ExtensionContext
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONObject

class BenchMarkerModule(context: ExtensionContext) : ExactExtension(context) {
    override fun later(name: String, args: JSONObject, reply: (JSONObject) -> Unit) {
        if (name != "mark") return reply(JSONObject().put("error", "NotSupportedError"))
        mark(args.optString("name"))
        reply(JSONObject())
    }

    private fun mark(name: String) {
        val uptime = SystemClock.uptimeMillis()
        val sinceStart = uptime - Process.getStartUptimeMillis()
        Trace.beginSection("BENCH_$name")
        try {
            Log.i(TAG, "BENCH_MARK $name $sinceStart $uptime")
            if (name == "FullyDrawn" && reportedFullyDrawn.compareAndSet(false, true)) {
                val activity = context.activity
                // reportFullyDrawn() is thread-safe; called here directly so its timestamp is this one.
                if (activity != null) {
                    activity.reportFullyDrawn()
                    // Macrobenchmark ends TTFD at the first UI-thread frame after reportFullyDrawn(). The canvas host
                    // can be idle by now, so ask for one frame; otherwise there is none and the cold run fails.
                    activity.window.decorView.postInvalidate()
                } else Log.w(TAG, "FullyDrawn: no activity in front, reportFullyDrawn() not called")
            }
        } finally {
            Trace.endSection()
        }
    }

    companion object {
        private const val TAG = "BenchMark"
        private val reportedFullyDrawn = AtomicBoolean(false)
    }
}
