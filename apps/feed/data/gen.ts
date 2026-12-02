// Deterministic fixtures for the `feed` benchmark app.
// Usage: bun apps/feed/data/gen.ts   (writes items-1k.json, avatars/*.png, data.sha256)
// The Stress screen's 1k/10k rows are generated in code (see SPEC.md), not bundled, so the bundle stays small.
// Never edit the outputs by hand; every framework implementation bundles the same bytes.
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

const OUT = import.meta.dir
const AVATARS = 16
const AVATAR_PX = 96

// mulberry32: tiny seeded PRNG so output is identical on every machine.
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = rng(20261202)
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!

const first = ['Ada', 'Grace', 'Linus', 'Margaret', 'Ken', 'Barbara', 'Dennis', 'Frances', 'Alan', 'Hedy', 'Tim', 'Radia', 'Guido', 'Sophie', 'Bjarne', 'Katherine'] as const
const last = ['Lovelace', 'Hopper', 'Torvalds', 'Hamilton', 'Thompson', 'Liskov', 'Ritchie', 'Allen', 'Turing', 'Lamarr', 'Berners-Lee', 'Perlman', 'van Rossum', 'Wilson', 'Stroustrup', 'Johnson'] as const
const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat'.split(' ')
const sentence = (min: number, max: number) => {
  const n = min + Math.floor(rand() * (max - min + 1))
  const s = Array.from({ length: n }, () => pick(words)).join(' ')
  return s[0]!.toUpperCase() + s.slice(1) + '.'
}

export type Item = {
  id: string
  index: number
  title: string
  subtitle: string
  body: string
  avatar: string // file name under avatars/
  likes: number
}

const items: Item[] = Array.from({ length: 1_000 }, (_, index) => ({
  id: `item-${index}`,
  index,
  title: `${pick(first)} ${pick(last)}`,
  subtitle: sentence(4, 9),
  body: [sentence(8, 16), sentence(8, 16), sentence(8, 16)].join(' '),
  avatar: `avatar-${String(index % AVATARS).padStart(2, '0')}.png`,
  likes: Math.floor(rand() * 500),
}))

writeFileSync(join(OUT, 'items-1k.json'), JSON.stringify(items))

// --- Minimal PNG encoder (RGBA, filter 0) -------------------------------------------------
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf: Uint8Array) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type: string, data: Uint8Array) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  Buffer.from(data).copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}
function png(width: number, height: number, pixel: (x: number, y: number) => [number, number, number, number]) {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0
    for (let x = 0; x < width; x++) raw.set(pixel(x, y), y * (width * 4 + 1) + 1 + x * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array())])
}

// Avatars: a two-tone diagonal gradient per index, so rows are visually distinct.
mkdirSync(join(OUT, 'avatars'), { recursive: true })
for (let i = 0; i < AVATARS; i++) {
  const hue = (i * 360) / AVATARS
  const [r1, g1, b1] = hsl(hue, 0.65, 0.55)
  const [r2, g2, b2] = hsl((hue + 40) % 360, 0.7, 0.35)
  const buf = png(AVATAR_PX, AVATAR_PX, (x, y) => {
    const t = (x + y) / (2 * AVATAR_PX)
    return [Math.round(r1 + (r2 - r1) * t), Math.round(g1 + (g2 - g1) * t), Math.round(b1 + (b2 - b1) * t), 255]
  })
  writeFileSync(join(OUT, 'avatars', `avatar-${String(i).padStart(2, '0')}.png`), buf)
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

// Checksums so every implementation can verify it bundles identical bytes.
const files = ['items-1k.json', ...readdirSync(join(OUT, 'avatars')).sort().map((f) => `avatars/${f}`)]
const sums = files.map((f) => `${createHash('sha256').update(readFileSync(join(OUT, f))).digest('hex')}  ${f}`).join('\n') + '\n'
writeFileSync(join(OUT, 'data.sha256'), sums)
console.log(`feed fixtures: ${items.length} items, ${AVATARS} avatars\n${sums}`)
