export type Stats = {
  n: number; median: number; p90: number; mean: number; stddev: number; min: number; max: number
  /** 95% confidence interval of the median (NaN when n < 5). */
  ciLow: number; ciHigh: number
}

const r2 = (x: number) => Math.round(x * 100) / 100

function quantile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p
  const lo = Math.floor(i)
  const hi = Math.ceil(i)
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo)
}

export const median = (values: number[]) => quantile([...values].sort((a, b) => a - b), 0.5)

export function stats(values: number[]): Stats {
  const xs = values.filter(Number.isFinite).sort((a, b) => a - b)
  const n = xs.length
  if (n === 0) return { n: 0, median: NaN, p90: NaN, mean: NaN, stddev: NaN, min: NaN, max: NaN, ciLow: NaN, ciHigh: NaN }
  const mean = xs.reduce((a, b) => a + b, 0) / n
  const stddev = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1))
  const [ciLow, ciHigh] = medianCI(xs)
  return { n, median: r2(quantile(xs, 0.5)), p90: r2(quantile(xs, 0.9)), mean: r2(mean), stddev: r2(stddev), min: r2(xs[0]!), max: r2(xs[n - 1]!), ciLow: r2(ciLow), ciHigh: r2(ciHigh) }
}

/** Drops the first [warmups] values (cache warm-up, JIT, page cache). */
export const dropWarmups = (values: number[], warmups: number) => (values.length > warmups ? values.slice(warmups) : values)

// Seeded so a report renders the same intervals every time from the same samples.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const RESAMPLES = 4000
const resample = (xs: number[], rand: () => number) => xs.map(() => xs[Math.floor(rand() * xs.length)]!)

/**
 * Distribution-free 95% interval of the median from order statistics (ranks n/2 ± 1.96·√n/2), so it costs one sort
 * even for per-frame samples.
 */
export function medianCI(values: number[]): [number, number] {
  const n = values.length
  if (n < 5) return [NaN, NaN]
  const xs = [...values].sort((a, b) => a - b)
  const half = (1.96 * Math.sqrt(n)) / 2
  const lo = Math.max(0, Math.floor(n / 2 - half) - 1)
  const hi = Math.min(n - 1, Math.ceil(n / 2 + half))
  return [xs[lo]!, xs[hi]!]
}

/** One display frame at 60 Hz: differences below it are within the markers' resolution. */
export const FRAME_MS = 1000 / 60

export type Comparison = { diff: number; low: number; high: number; verdict: 'a-faster' | 'b-faster' | 'tie' | 'unknown' }

/**
 * Median(a) − median(b) with a 95% bootstrap interval. A tie when the interval includes 0 or the difference is under
 * [minEffect] (one frame for times): then the samples do not show which is faster.
 */
export function compare(a: number[], b: number[], minEffect = FRAME_MS): Comparison {
  const diff = median(a) - median(b)
  if (a.length < 5 || b.length < 5) return { diff, low: NaN, high: NaN, verdict: 'unknown' }
  const rand = rng(2)
  const ds = Array.from({ length: RESAMPLES }, () => median(resample(a, rand)) - median(resample(b, rand))).sort((x, y) => x - y)
  const low = quantile(ds, 0.025)
  const high = quantile(ds, 0.975)
  const verdict = (low <= 0 && high >= 0) || Math.abs(diff) < minEffect ? 'tie' : diff < 0 ? 'a-faster' : 'b-faster'
  return { diff: r2(diff), low: r2(low), high: r2(high), verdict }
}

/** Below this many samples a row is shown but not ranked. */
export const MIN_RANKED_N = 20
