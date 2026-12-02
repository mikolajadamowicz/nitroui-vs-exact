export type Stats = { n: number; median: number; p90: number; mean: number; stddev: number; min: number; max: number }

export function stats(values: number[]): Stats {
  const xs = values.filter(Number.isFinite).sort((a, b) => a - b)
  const n = xs.length
  if (n === 0) return { n: 0, median: NaN, p90: NaN, mean: NaN, stddev: NaN, min: NaN, max: NaN }
  const q = (p: number) => {
    const i = (n - 1) * p
    const lo = Math.floor(i)
    const hi = Math.ceil(i)
    return xs[lo]! + (xs[hi]! - xs[lo]!) * (i - lo)
  }
  const mean = xs.reduce((a, b) => a + b, 0) / n
  const stddev = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1))
  const r = (x: number) => Math.round(x * 100) / 100
  return { n, median: r(q(0.5)), p90: r(q(0.9)), mean: r(mean), stddev: r(stddev), min: r(xs[0]!), max: r(xs[n - 1]!) }
}

/** Drops the first [warmups] values (cache warm-up, JIT, page cache). */
export const dropWarmups = (values: number[], warmups: number) => (values.length > warmups ? values.slice(warmups) : values)
