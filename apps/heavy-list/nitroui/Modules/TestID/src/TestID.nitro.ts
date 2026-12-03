import { Android, iOS, type HybridObject } from 'nitro-core'
import type { View } from 'nitro-ui-renderer/hybrids'

export * from '#nitro/TestID'

/**
 * Sets UI-test identifiers on renderer views. NitroUI 0.2.1 has no testID / accessibility identifier
 * prop, so this app-local module provides one (see BENCH_NOTES.md).
 * iOS: `accessibilityIdentifier`. Android: `AccessibilityNodeInfo.viewIdResourceName`
 * (what UiAutomator `By.res(id)` matches, the same approach as React Native's testID).
 */
@iOS({ language: 'swift', implementation: { className: 'HybridTestID' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridTestID' } })
export declare class TestID extends HybridObject {
  public constructor()
  /** Sets the identifier of a mounted renderer view. */
  setTestID(view: View, id: string): void
  /**
   * Sets the identifiers of the native tab bar buttons (in tab order) of the tab navigator that
   * contains `view`. Returns false when no tab bar is reachable yet (retry on a later frame).
   */
  setTabBarTestIDs(view: View, ids: string[]): boolean
}
