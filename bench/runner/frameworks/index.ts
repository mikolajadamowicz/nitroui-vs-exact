import type { Framework } from '../manifest'
import { exact } from './exact'
import { expo } from './expo'
import { nitroui } from './nitroui'
import type { FrameworkAdapter } from './types'

/** Adding a framework = one adapter here + its key in bench/schema/bench.app.schema.json and manifest.ts. */
export const adapters: Record<Framework, FrameworkAdapter> = { nitroui, exact, expo }
