import { mark } from 'marker-expo';
import { useLayoutEffect } from 'react';

let fullyDrawn = false;

/**
 * FullyDrawn, once per process: the first message row's layout effect (the row is committed with real data,
 * not the recycled slot's placeholder), then one requestAnimationFrame, as the feed app's FlashList onLoad does.
 */
export function useFullyDrawnOnce(): void {
  useLayoutEffect(() => {
    if (fullyDrawn) return;
    fullyDrawn = true;
    requestAnimationFrame(() => mark('FullyDrawn'));
  }, []);
}
