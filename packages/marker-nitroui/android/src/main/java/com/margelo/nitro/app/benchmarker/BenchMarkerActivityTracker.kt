package com.margelo.nitro.app.benchmarker

import android.app.Activity
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer
import java.lang.ref.WeakReference

/**
 * Registered through `nitroUI.android.activityInitializer` in package.json; NitroUI calls it on the
 * main thread for each NitroActivity before JavaScript starts. Keeps a weak reference so `mark()`
 * can call `Activity.reportFullyDrawn()`.
 */
object BenchMarkerActivityTracker : NitroActivityInitializer {
  @Volatile
  private var activity: WeakReference<NitroActivity>? = null

  override fun onCreate(activity: NitroActivity) {
    this.activity = WeakReference(activity)
  }

  fun currentActivity(): Activity? = activity?.get()
}
