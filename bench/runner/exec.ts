import { spawnSync, spawn, type ChildProcess } from 'node:child_process'

export type RunOptions = { cwd?: string; env?: Record<string, string | undefined>; quiet?: boolean; allowFail?: boolean; input?: string }

/** Runs a command, streaming output unless quiet. Returns stdout (captured even when streamed). */
export function run(cmd: string[], opts: RunOptions = {}): { code: number; stdout: string; stderr: string; ms: number } {
  const started = performance.now()
  if (!opts.quiet) console.log(`$ ${cmd.join(' ')}${opts.cwd ? `   (in ${opts.cwd})` : ''}`)
  const res = spawnSync(cmd[0]!, cmd.slice(1), {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env } as NodeJS.ProcessEnv,
    encoding: 'utf8',
    input: opts.input,
    maxBuffer: 1024 * 1024 * 512,
    stdio: opts.quiet ? ['pipe', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe'],
  })
  const ms = performance.now() - started
  const stdout = res.stdout ?? ''
  const stderr = res.stderr ?? ''
  if (!opts.quiet) {
    if (stdout) process.stdout.write(tail(stdout, 40))
    if (stderr) process.stderr.write(tail(stderr, 40))
  }
  const code = res.status ?? (res.error ? 127 : 1)
  if (code !== 0 && !opts.allowFail) {
    throw new Error(`command failed (${code}): ${cmd.join(' ')}\n${tail(stderr || stdout, 60)}`)
  }
  return { code, stdout, stderr, ms }
}

/** Runs a command with live, unbuffered output (long builds). */
export function runLive(cmd: string[], opts: RunOptions = {}): { code: number; ms: number; output: string } {
  const started = performance.now()
  console.log(`$ ${cmd.join(' ')}${opts.cwd ? `   (in ${opts.cwd})` : ''}`)
  const res = spawnSync('bash', ['-o', 'pipefail', '-c', `${cmd.map(shellQuote).join(' ')} 2>&1 | tee /dev/stderr`], {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env } as NodeJS.ProcessEnv,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ['inherit', 'pipe', 'inherit'],
  })
  const code = res.status ?? 1
  if (code !== 0 && !opts.allowFail) throw new Error(`command failed (${code}): ${cmd.join(' ')}`)
  return { code, ms: performance.now() - started, output: res.stdout ?? '' }
}

/** Starts a background process (e.g. `log stream`); caller must kill it. */
export function background(cmd: string[], onLine: (line: string) => void, opts: RunOptions = {}): ChildProcess {
  const child = spawn(cmd[0]!, cmd.slice(1), { cwd: opts.cwd, env: { ...process.env, ...opts.env } as NodeJS.ProcessEnv })
  let buf = ''
  child.stdout?.on('data', (d: Buffer) => {
    buf += d.toString()
    let i: number
    while ((i = buf.indexOf('\n')) >= 0) {
      onLine(buf.slice(0, i))
      buf = buf.slice(i + 1)
    }
  })
  return child
}

/** Like run() but returns trimmed stdout or undefined on failure; for probing the environment. */
export function probe(cmd: string[], opts: RunOptions = {}): string | undefined {
  try {
    const r = spawnSync(cmd[0]!, cmd.slice(1), { cwd: opts.cwd, encoding: 'utf8', env: { ...process.env, ...opts.env } as NodeJS.ProcessEnv, timeout: 30_000 })
    if (r.status !== 0) return undefined
    return ((r.stdout ?? '') + (r.stdout ? '' : r.stderr ?? '')).trim()
  } catch {
    return undefined
  }
}

export const which = (bin: string) => probe(['sh', '-c', `command -v ${shellQuote(bin)}`])

export function shellQuote(s: string) {
  return /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`
}

function tail(text: string, lines: number) {
  const all = text.split('\n')
  const out = all.length > lines ? ['…', ...all.slice(-lines)] : all
  return out.join('\n') + (text.endsWith('\n') ? '' : '\n')
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
