import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeVariant } from '../../tools/make-variants'
import { adapters } from './frameworks'
import type { Target } from './manifest'

const INSTALLED = '.variant-installed'

/** Generates a variant target's sources from its base (if stale) and installs its dependencies once per generation. */
export function ensureVariant(t: Target) {
  if (!t.impl.variant) return
  // makeVariant replaces every source file on regeneration, the marker included.
  if (makeVariant(t.app, t.id) || !existsSync(join(t.dir, INSTALLED))) {
    console.log(`\n▶ ${t.app.name}/${t.id}: generated from ${t.impl.variant.from} (${t.impl.variant.label}); installing`)
    adapters[t.framework].install(t)
    writeFileSync(join(t.dir, INSTALLED), '')
  }
}
