import { expect, test } from 'bun:test'
import { compare, medianCI, stats } from './stats'

const spread = (center: number, n = 30) => Array.from({ length: n }, (_, i) => center + ((i * 7) % 11) - 5)

test('stats carries a median CI that contains the median', () => {
  const s = stats(spread(100))
  expect(s.n).toBe(30)
  expect(s.ciLow).toBeLessThanOrEqual(s.median)
  expect(s.ciHigh).toBeGreaterThanOrEqual(s.median)
})

test('intervals are deterministic', () => {
  expect(medianCI(spread(50))).toEqual(medianCI(spread(50)))
})

test('too few samples give no interval', () => {
  expect(Number.isNaN(stats([1, 2, 3]).ciLow)).toBe(true)
  expect(compare([1, 2], [3, 4]).verdict).toBe('unknown')
})

test('clear separation is ranked, overlap and sub-frame gaps are ties', () => {
  expect(compare(spread(100), spread(200)).verdict).toBe('a-faster')
  expect(compare(spread(200), spread(100)).verdict).toBe('b-faster')
  expect(compare(spread(100), spread(101)).verdict).toBe('tie')
  // Separated but smaller than one frame.
  expect(compare(spread(100).map((x) => x / 100), spread(110).map((x) => x / 100)).verdict).toBe('tie')
})
