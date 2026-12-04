# `heavy-list` app spec

A chat feed of 10,000 rich messages, ported from Exact's own heavy-list benchmark
(`vendor/exact/bench/heavy-list/`). The screen, the row and the parity rules are that benchmark's `SPEC.md`; this
file says what is taken from it, what is left out, and where each port departs. Implementations: `nitroui/`
(new), `exact/` (Exact's `exact-heavylist/`, built from outside the checkout), `expo/` (Exact's `expo/` on iOS,
plus a Jetpack Compose twin for Android). Per-port detail is in each `BENCH_NOTES.md`.

## Data

`vendor/exact/bench/heavy-list/gen.py` is the one source; nothing is committed here.

```sh
python3 -m pip install Pillow==11.3.0   # 11.3.0 reproduces vendor/exact/bench/heavy-list/data.sha256
apps/heavy-list/prepare.sh              # PYTHON=<venv>/bin/python if Pillow lives in a venv; FORCE=1 regenerates
```

`prepare.sh` runs a temporary copy of `gen.py` (it writes next to itself, and `vendor/exact` stays untouched),
moves the output to `data/` (`messages.json`, 6.8 MB, and `images/*.jpg`: 24 avatars, 60 photos of mixed aspect
with a 1600 px long side, 20 link thumbnails), checks it against the vendor's `data.sha256`, and runs
`bun tools/sync-fixtures.ts`, which copies it into each app:

| App | messages.json | images |
|---|---|---|
| `nitroui/` | `src/data/` (imported by JS) | `src/assets/images/` (one static import each, `src/data/images.ts`) |
| `exact/` | beside app.json (`include_bytes!` in the data crate) | `assets/images/` |
| `expo/` | `assets/data/` (imported by JS) | `assets/images/` (one `require` each, `src/images.ts`) |

All of these are git-ignored. `bun bench install` runs `prepare.sh` before installing the app's dependencies
(it only regenerates when `data/` is missing, so Pillow is needed once), and `bun bench validate` checks the copies.

Message fields: `id`, `index`, `author`, `avatar`, `minutesAgo`, `paragraphs` (each an array of runs `{t, s?}`,
`s` ∈ bold | italic | code | link | mention | tag), optional `photos` (1-4, `{src, w, h}`), `link`
`{thumb, title, description, site}`, `quote` `{id, author, excerpt}`, `reactions` `[{emoji, count}]`.

## Screen and row

As the vendor spec: a top bar ("Heavy list", "Live: off") above one vertical list of all 10,000 messages, oldest
first, white, rows separated by a 0.5 pt #E5E5EA hairline inset 68 pt. Row: padding 12/16, a 40 pt circular
avatar, then a column of header (author 15 semibold, relative time 13 #8E8E93), optional quote box (3 pt
#C7C7CC bar, #F2F2F7, radius 8, two-line excerpt), paragraphs (16 regular, one text flow of styled runs, 8
apart), optional photo grid (1: own aspect capped at 320; 2: squares; 3: a 2/3 square and two stacked; 4: 2×2;
gap 4, radius 12), optional link card (0.5 #D1D1D6 border, radius 12, 140 pt thumbnail, site/title/description)
and optional reaction chips (wrapping, gap 6, 28 tall, radius 14, #F2F2F7; tapping one adds one). Images decode
at the displayed size off the main thread, with a #E5E5EA placeholder.

Left out in every port: **live mode** (`BENCH_LIVE`, inserts and bumps every 250 ms). The relative times are
static. Exact's port still contains the original's live mode, but no scenario turns it on.

## Accessibility ids and marker

| Id | Element |
|---|---|
| `messages` | the list (NitroUI: the `View` wrapping its `List`; Exact: `list testId`; Expo: `accessibilityIdentifier` on iOS, `testID` (Compose `testTag` as resource id) on Android) |

**`FullyDrawn`** is sent once, when the list's first screen of rows with data is drawn, through
`packages/marker-<framework>` (the feed app's `mark(name)` modules, unchanged):

| Port | When |
|---|---|
| NitroUI | first bound row's `useLayoutEffect`, then 1 rAF (iOS) / 2 (Android), as feed |
| Exact | `task drawn when page.presented and feed.rows.length > 0`, `after(1, …, wait=frame)`, as feed |
| Expo | first row's `useLayoutEffect` (the row rendered into its recycled slot), then 1 rAF |

None waits for images to decode.

## Scenarios

`startup` (TTID, TTFD = `FullyDrawn`; the step is `waitMarker: FullyDrawn`), `scroll` (10 fast flings down, 10
up on `messages`), `memory`, `size`, `build`. Exact on Android has `uiUnsupported`: its canvas host does not put
`testId` in the accessibility tree, so the scroll scenario skips it, as in feed.

## Parity gaps

| Port | Gap |
|---|---|
| NitroUI | **No rich text.** NitroUI 0.2.1's `Text` has one style per label (no nested text, italic, underline, monospace or inline background), so each paragraph is one plain 16 pt string: bold, italic, code, link, mention and tag styling are missing. This is cheaper text work than the other ports. An app-local native rich-text view would need a patch to `nitro-ui-renderer` (its measuring `LayoutNode` initializer is internal). |
| NitroUI | No row accessibility label (no accessibility props). Quote bar is a 3 pt `View`, not a border (no per-side borders). On Android the first row's author label is measured too narrow and shows "A…" (later rows are right). |
| Exact | **Data at run time; a baked variant beside it.** The data source is Rust (`exact/data/`). The `exact` port asks it for `messages()` from a mount task, so the JSON is parsed at run time as the NitroUI and Expo ports parse it in JavaScript. The `exact-baked` variant (generated from `exact/`, see `bench.app.json`) is upstream's build: `messages()` is answered at build time, the 10,000 rows are compiled into the plan, and the first frame shows them. Reports show it in its own column. |
| Exact | On iOS the list adds the platform list's leading inset and a separator above the first row. The link card's site is upper-cased in the data source (no `text-transform`). The quote ellipsis breaks at a word. |
| Expo (iOS) | From the vendor port: nested SwiftUI `Text` takes no background or underline, so code runs have no #F2F2F7 fill and links are not underlined; reaction chips are broken into lines in JS from an estimated chip width (no wrapping layout). |
| Expo (Android) | **Not the vendor's code**: the vendor port is SwiftUI-only. Android uses @expo/ui's Jetpack Compose components (`LazyColumn` + `LazyColumn.Items`, the same data/recycling API as SwiftUI's `List.ForEach`), with nested Compose `Text` spans (all six run styles render, including code background and link underline) and `FlowRow` for the chips. The header row aligns to the bottom, not the baseline (no baseline option); the link card's 0.5 border is a rectangle clipped at the rounded corners (the border modifier takes no shape). |
| Expo (both) | Images are expo-image views hosted in the native tree with `RNHostView` (as the vendor port), so each image is a React Native view inside the SwiftUI / Compose row. |
