import { BenchMarker } from './BenchMarker.nitro'

const marker = new BenchMarker()

/** Emits a benchmark marker (synchronous, cheap). */
export function mark(name: string): void {
  marker.mark(name)
}
