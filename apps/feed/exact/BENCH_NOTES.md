# feed / Exact: implementation notes

How `apps/feed/SPEC.md` maps onto Expo Exact (pre-1.0, `vendor/exact`), and where Exact cannot say it exactly.

## Files

- `app.contract`: every screen, the stress operations, and the marker tasks.
- `app.ts`: the data module. It imports `items-1k.json` and answers `loadItems()`.
- `app.test.contract`: tests for the feed, detail, form and stress screens (`bun exact.mjs test web` passes 4/4).
- `package.json` / `bun.lock`: `@bench/marker-exact` as `file:../../../packages/marker-exact`, added with
  `bun exact.mjs add ../../../packages/marker-exact`.

## Marker module (`packages/marker-exact`)

The module is an Exact module package: an interface `exact.json` plus `apple/` (Swift, `ExactPackage`) and
`android/` (Kotlin, `ExactExtension`) implementations. Its one name is the send `mark(name=)`, which answers
nothing. Contract calls it as a statement in an action (`mark(name="FullyDrawn")`). No TypeScript hop, no
`native.call`. The build binds each implementation from the app's dependency (`implementationFor` in
`js/bake/src/typescript.mjs`). Bun copies a `file:` dependency into `node_modules`, so after editing the
package, run `bun install` in this directory again.

On web, linux, windows, macOS, tvOS and the terminal, the send is declared `unsupported`. There a call is
journaled as `mark: refused: NotSupportedError` and the action still commits, which is what the web tests see.

## When each marker fires

Exact views are pure, and Exact has no `onLayout`, `useEffect` or post-commit callback. The nearest
documented hook is a Contract `task` armed by the commit we care about, running
`after(1, action, wait=frame)`. The timer guide says `wait=frame` runs "at the next frame callback at or after
the deadline; request a frame if necessary". `after(0, …)` is refused: 1 ms is the minimum, and it means
"a commit later".

| Marker | Trigger |
|---|---|
| `FullyDrawn` | `task drawn when page.presented and items.length > 0 and not fullyDrawn`. `page.presented` (from `exactPage()`) is "true from the present of the page's first picture". `items.length > 0` turns true in the commit that puts the rows from `app.ts` into `feed-list`. A `fullyDrawn` flag makes it fire once. |
| `DetailShown` | `task shown mount` in the `Detail` component (the pushed route's content). It mounts in the commit that pushes the route. |
| `StressDone` | Each stress action bumps `stressOp`. `task stressDone when stressOp > 0 key=stressOp` re-arms on each bump. |

How accurate this is:
- The action runs at the first display-frame callback after the commit. That is the same frame in which the host
  draws or presents that commit, so the mark lands within about one frame (±16 ms at 60 Hz) of the data's
  first visible frame. I can't tell from the docs whether the mark comes before or after the GPU present
  in that frame. For a tighter number, combine the logcat `BENCH_MARK` with a frame trace (Perfetto, Instruments).
- On a host that does not honour `wait=frame`, the timer fires at its 1 ms deadline, a commit later. That can
  be before the frame is drawn. The Apple host and the painted (Android/Linux) presenter both accept frame
  waits (`timer_waits` / `WaitKinds::FRAME`).
- The send then crosses from the runner to the platform module: one dispatch, main thread on Apple. The
  timestamp is taken first in `mark`.
- Android `reportFullyDrawn()` is called from the same `mark`, so TTFD (`Fully drawn` in logcat/Perfetto)
  matches the `FullyDrawn` line.
- I did not need the Android fallback from `host/android/README.md` (subclassing `ExactActivity` and using
  `drive()`). The fallback would only time the first frame, not the frame that carries data.

## Data loading (fairness)

`app.ts` imports the JSON (docs/recipes/shipped-data.md), and `resource items = loadItems()` reads it.

By default a native Exact build bakes each resource's first answer into the plan, which the first frame
decodes. Because of that, the idiomatic version would show the 1,000 rows without the TypeScript module
being involved at all. That breaks the benchmark's rule that app JavaScript/TypeScript supplies the data. So
`loadItems` reads `exactProcess()`. The docs say "answers reading exactProcess() are never baked", and
`js/tests/it/inputs.rs` (`…_not_baked`) tests it. The first frame shows an empty `feed-list`. The rows arrive
when the native host has loaded the Hermes module (after first pixel) and answered `loadItems`. That commit
arms `FullyDrawn`. This is a deliberate deviation from Exact's default and it makes Exact's TTFD worse.
Removing the `exactProcess()` line would restore Exact's normal baked-first-frame behaviour.

## Stress operations

These are written in Contract, not TypeScript. Contract actions have no loops, but they do have list
expressions, so each operation is one assignment:
- create: `range(n).map(i => Row(id=from + i, label=label(from + i)))`
- update: `rows.map((r, i) => i % 10 == 0 ? … : r)`
- swap: `rows.map((r, i) => i == 1 ? rowAt(rows, 998) : i == 998 ? rowAt(rows, 1) : r)`

The word tables and `label(id)` are a `fn` implementing the spec's generator exactly. `nextId` is Contract
`state`, starts at 1 and is never reset. I chose this over a TypeScript mutation because it is Exact's
idiomatic place for UI state: a synchronous action, with no async round trip to the data module and back.
The tap → `StressDone` time therefore includes Contract evaluation, the collection diff and layout, but no
JavaScript.

## Spec items Exact can't express exactly

- **Tab bar**: a root `row role="tablist"` becomes the platform tab bar (UIKit's `UITabBar` on iOS). The tab
  buttons carry `testId="tab-feed|tab-form|tab-stress"`. The host decides how a test id reaches the native
  bar item's accessibility identifier.
- **Titles**: each route's `header` is the platform navigation bar, and its heading is the title ("Feed", the
  item's title on Detail). Form and Stress get the titles "Form" and "Stress", which the spec does not name.
- **Hairline separator**: Exact's guidance is to draw no separator in a list (the platform's rows decide). To
  match the spec, each row ends with a `box height=0.5` (#C6C6C8), as the heavy-list bench does.
- **Literal colours** (#666 grey): kept as the spec says, with `// exact-accept lower-colour-one-scheme`.
  They do not adapt to dark mode.
- **Preview "(n chars)"**: kept literally ("1 chars"), with `// exact-accept lower-count-plural`.
- **Row press**: a feed row is a `link href=path("detail", index)`. The host draws its own press feedback.
- **Like**: the liked state lives in the `Detail` component, so it resets when the detail is pushed again.
  The spec does not say whether it should persist.
- **`stress-row-<i>`**: `<i>` is the row's index in the list (`for r, i in rows`), as in the Expo
  implementation. A row's key is its `id`.
- **Back keeps scroll position**: the routes stay mounted (`for e in t.stack`), so the feed keeps its scroll.
- **Marker timing**: about one frame, as described above. Exact has no exact post-commit hook.

## Not verified here (Linux container, no macOS, no Android SDK/emulator)

- I have not compiled the Swift or Kotlin of `@bench/marker-exact` (`import Darwin` for `notify_post`, the
  `ExactPackage` / `ExactExtension` signatures). They follow `packages/store-review` and
  `packages/fixtures/camera-calibration`.
- The native bake opt-out and the `wait=frame` timing on device.
- What was checked: `contract build --json` reports no errors or warnings, `app.ts` type-checks, and
  `CHROME=/usr/bin/google-chrome bun exact.mjs test web` passes 4/4. Under the web agent, `mark` is refused
  as unsupported and `FullyDrawn` fires one virtual frame after the data.
