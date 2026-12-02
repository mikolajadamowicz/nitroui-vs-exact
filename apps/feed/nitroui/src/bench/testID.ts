import { useCallback } from 'react'
import type { View } from 'nitro-ui-renderer/hybrids'
import { setTabBarTestIDs, setTestID } from 'app-testid'

/**
 * NitroUI 0.2.1 has no testID prop. This returns a ref callback that sets the accessibility
 * identifier (iOS) / accessibility view id (Android) through the app-local TestID module.
 * The callback changes with `id`, so recycled list cells get the id of the row they show.
 */
export function useTestID<T extends View>(id: string): (view: T | null) => void {
  return useCallback((view: T | null) => {
    if (view !== null) setTestID(view, id)
  }, [id])
}

/** Sets the native tab bar button ids once the tab bar is reachable from `view`. */
export function applyTabBarTestIDs(view: View, ids: string[], attempts = 60): void {
  if (setTabBarTestIDs(view, ids) || attempts <= 1) return
  requestAnimationFrame(() => applyTabBarTestIDs(view, ids, attempts - 1))
}
