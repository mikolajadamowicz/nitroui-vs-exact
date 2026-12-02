import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** Newest file/dir under [dir] whose name matches [re] (depth-limited walk). */
export function newest(dir: string, re: RegExp, depth = 8): string | undefined {
  let best: { path: string; mtime: number } | undefined
  const walk = (d: string, level: number) => {
    if (level > depth || !existsSync(d)) return
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, entry.name)
      if (re.test(entry.name)) {
        const m = statSync(p).mtimeMs
        if (!best || m > best.mtime) best = { path: p, mtime: m }
        if (entry.isDirectory()) continue // don't descend into .app bundles
      }
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') walk(p, level + 1)
    }
  }
  walk(dir, 0)
  return best?.path
}

export function required(path: string | undefined, what: string): string {
  if (!path || !existsSync(path)) throw new Error(`build finished but no ${what} was found`)
  return path
}
