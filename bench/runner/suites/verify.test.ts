import { expect, test } from 'bun:test'
import { analyse } from './verify'

const frame = (v: number) => new Uint8Array(54 * 96).fill(v)

test('finds the launch and the settled picture', () => {
  // home ×3, splash ×2, half-drawn, content ×4
  const frames = [0, 0, 0, 200, 200, 120, 90, 90, 90, 90].map(frame)
  const times = frames.map((_, i) => i * 16)
  expect(analyse(frames, times)).toMatchObject({ firstChange: 48, visualComplete: 96 })
})

test('no change means no launch', () => {
  expect(analyse([0, 0, 0, 0].map(frame), [0, 1, 2, 3])).toBeUndefined()
})
