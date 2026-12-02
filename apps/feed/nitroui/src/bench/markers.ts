import { mark } from 'app-benchmarker'
import { Platform } from 'nitro-ui-core'

/**
 * Runs `callback` once the frame containing the current changes has been produced.
 *
 * iOS: React commits and List cell binding land in the current run-loop turn's Core Animation
 * commit, so the next CADisplayLink callback (one requestAnimationFrame) comes after it.
 * Android: requestAnimationFrame is a Choreographer frame callback, which runs *before* that
 * frame's traversal (layout / RecyclerView binding / draw). A second requestAnimationFrame is
 * therefore needed to land after the traversal that shows the change.
 */
export function afterNextFrame(callback: () => void): void {
  requestAnimationFrame(() => {
    if (Platform.OS === 'android') {
      requestAnimationFrame(() => callback())
    } else {
      callback()
    }
  })
}

let fullyDrawnScheduled = false

/** Emits `FullyDrawn` once per process, after the first frame that shows feed rows with data. */
export function markFullyDrawnOnce(): void {
  if (fullyDrawnScheduled) return
  fullyDrawnScheduled = true
  afterNextFrame(() => mark('FullyDrawn'))
}

export function markAfterNextFrame(name: 'DetailShown' | 'StressDone'): void {
  afterNextFrame(() => mark(name))
}
