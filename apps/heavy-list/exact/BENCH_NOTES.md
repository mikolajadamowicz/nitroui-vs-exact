# heavy-list / Exact: implementation notes

A port of Exact's own `vendor/exact/bench/heavy-list/exact-heavylist/` (its `README.md` has the item-by-item
mapping of the spec to Contract, which still holds). What changed to build it from outside the checkout, the way
`apps/feed/exact` is built:

## Build

- The original is a Cargo workspace inside the checkout: `apple/`, `android/`, `web/` and `windows/` host crates
  with build scripts that bake the plan, and `[patch.crates-io]` paths relative to the checkout. Here only the data
  crate is kept (`data/`), as a member of the workspace exact2 generates (`package.workspace = "../.exact/shells"`,
  exact2's crates as `exact-plan.workspace = true` / `exact-runner.workspace = true`). app.json names it in
  `rust.data` (`docs/reference.md`, "Rust data sources"), and `bun exact.mjs ios|android` generates and builds the
  host crates under `.exact/shells/`, as for feed. The generated hosts link no JavaScript engine (there is no
  `app.ts`).
- `exact.mjs` is the feed app's seed with this app's name; `bun exact.mjs update` refreshed `AGENTS.md`,
  `CLAUDE.md` and `.vscode/`.
- `messages.json` (beside app.json) and `assets/images/*.jpg` are copied by `apps/heavy-list/prepare.sh` and are
  git-ignored. The data crate `include_bytes!`s `../../messages.json`.

## Changes to the original

- `app.contract`: `use mark from "@bench/marker-exact"` and the `FullyDrawn` task (below); images under
  `assets/images/` instead of `assets/`. Everything else, including live mode (`BENCH_LIVE=1`) and the
  `BENCH_MOTION` probe bars, is the original.
- `data/src/lib.rs`: the JSON's path, the app id (`com.bench.heavylist.exact`), and no `bind` override (the
  original only left an `exact-ink` trace mark there).
- app.json: bundle id `com.bench.heavylist.exact`, iOS and Android hosts only, and the 1024 px icon the iOS
  archive needs (as feed).

## Marker

`FullyDrawn`: `task drawn when page.presented and feed.rows.length > 0 and not fullyDrawn` runs
`after(1, markFullyDrawn, wait=frame)`, the feed app's pattern. `page.presented` is true from the present of the
page's first picture.

## Data is baked (unlike feed)

The data source answers `messages()` at build time, so the 10,000 rows are compiled into the plan (about 8 MB) and
the first frame already has them; no JavaScript runs at all. This is how Exact's own benchmark is built and is
kept, but it departs from `docs/METHODOLOGY.md` rule 4, which the feed app follows by opting out of the bake: in
the NitroUI and Expo ports, JavaScript parses `messages.json` before the first row. Exact's TTFD here therefore
includes no data loading, only the plan decode. See `apps/heavy-list/SPEC.md`.

## Gaps (from the original's README, re-checked on the simulator)

- No `text-transform`: the link card's site is upper-cased in the data source.
- On iOS the list draws its rows with the platform list's leading inset and a separator above the first row,
  so the avatar sits further right than in the other ports.
- The quote excerpt's ellipsis breaks at a word boundary.
- Android UI scenarios cannot run: the Canvas host does not put `testId` in the accessibility tree
  (`uiUnsupported` in `bench.app.json`).
