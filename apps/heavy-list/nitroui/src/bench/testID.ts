import { useCallback } from 'react'
import type { View } from 'nitro-ui-renderer/hybrids'
import { setTestID } from 'app-testid'

/**
 * NitroUI 0.2.1 has no testID prop. This returns a ref callback that sets the accessibility
 * identifier (iOS) / accessibility view id (Android) through the app-local TestID module
 * (the same module as apps/feed/nitroui).
 */
export function useTestID<T extends View>(id: string): (view: T | null) => void {
  return useCallback((view: T | null) => {
    if (view !== null) setTestID(view, id)
  }, [id])
}
