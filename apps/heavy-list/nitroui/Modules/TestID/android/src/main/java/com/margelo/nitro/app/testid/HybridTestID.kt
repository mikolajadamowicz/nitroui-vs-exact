package com.margelo.nitro.app.testid

import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.margelo.nitro.renderer.HybridViewSpec
import com.margelo.nitro.renderer.NativeView

class HybridTestID : HybridTestIDSpec() {
  override fun setTestID(view: HybridViewSpec, id: String) {
    val native = (view as? NativeView)?.nativeState?.view ?: return
    applyTestID(native, id)
  }

  override fun setTabBarTestIDs(view: HybridViewSpec, ids: Array<String>): Boolean {
    val native = (view as? NativeView)?.nativeState?.view ?: return false
    val bar = findBottomNavigation(native.rootView) ?: return false
    val menu = bar.menu
    if (menu.size() < ids.size) return false
    for ((index, id) in ids.withIndex()) {
      // Material item views use the menu item id as their view id.
      val itemView = bar.findViewById<View>(menu.getItem(index).itemId) ?: return false
      applyTestID(itemView, id)
    }
    return true
  }

  companion object : HybridTestIDSpec.Companion {
    override fun constructor() = HybridTestID()

    /**
     * Exposes the id as the accessibility node's view id resource name, which UiAutomator reports as
     * `resource-id` (React Native's testID works the same way). View.tag is owned by the renderer.
     */
    private fun applyTestID(view: View, id: String) {
      view.accessibilityDelegate = object : View.AccessibilityDelegate() {
        override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
          super.onInitializeAccessibilityNodeInfo(host, info)
          info.viewIdResourceName = id
        }
      }
    }

    private fun findBottomNavigation(view: View): BottomNavigationView? {
      if (view is BottomNavigationView) return view
      if (view is ViewGroup) {
        for (index in 0 until view.childCount) {
          val found = findBottomNavigation(view.getChildAt(index))
          if (found != null) return found
        }
      }
      return null
    }
  }
}
