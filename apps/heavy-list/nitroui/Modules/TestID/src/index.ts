import type { View } from 'nitro-ui-renderer/hybrids'
import { TestID } from './TestID.nitro'

const native = new TestID()

/** Sets the UI-test identifier of a mounted renderer view (refs of View, Text, List, TextInput, ...). */
export function setTestID(view: View, id: string): void {
  native.setTestID(view, id)
}

/** Sets tab bar button identifiers, in tab order. Returns false if the tab bar is not reachable yet. */
export function setTabBarTestIDs(view: View, ids: string[]): boolean {
  return native.setTabBarTestIDs(view, ids)
}
