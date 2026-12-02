package com.bench.macro

import android.os.Bundle
import android.util.Base64
import androidx.benchmark.macro.BaselineProfileMode
import androidx.benchmark.macro.CompilationMode
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONArray

/** Instrumentation arguments passed by bench/runner (`-e key value`). */
object Args {
  private val args: Bundle get() = InstrumentationRegistry.getArguments()

  /** Package of the app under test, e.g. com.bench.feed.nitroui. */
  val targetPackage: String get() = requireNotNull(args.getString("targetPackage")) { "pass -e targetPackage <package>" }

  val iterations: Int get() = args.getString("iterations")?.toInt() ?: 10

  /** Scenario name, used in the result name and to label latency samples. */
  val scenario: String get() = args.getString("scenario") ?: "scenario"

  /** Steps that wait until the first screen is ready (from the manifest's `startup` steps). */
  val readySteps: JSONArray get() = decode(args.getString("readySteps"))

  /** Steps of the measured scenario. */
  val steps: JSONArray get() = decode(args.getString("steps"))

  /** Marker that defines "fully drawn"; empty when the app has none. */
  val fullyDrawnMarker: String? get() = args.getString("fullyDrawnMarker")?.takeIf { it.isNotEmpty() }

  /**
   * How the target is compiled before measuring. `partial` (default) = baseline profile if the app ships one,
   * like a Play Store install; `none` = interpreted/JIT only; `full` = AOT everything.
   */
  val compilationMode: CompilationMode
    get() = when (args.getString("compilation") ?: "partial") {
      "none" -> CompilationMode.None()
      "full" -> CompilationMode.Full()
      else -> CompilationMode.Partial(BaselineProfileMode.UseIfAvailable)
    }

  private fun decode(value: String?): JSONArray =
    if (value.isNullOrEmpty()) JSONArray() else JSONArray(String(Base64.decode(value, Base64.NO_WRAP or Base64.URL_SAFE)))
}
