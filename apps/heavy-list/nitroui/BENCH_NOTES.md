# NitroUI heavy-list: benchmark notes

NitroUI 0.2.1. There is no NitroUI version of Exact's heavy-list benchmark, so this one is new. It is built the
way `apps/feed/nitroui` builds its feed: native project, `Modules/TestID` and the marker workspace package are
copied from that app, and only `src/` differs. Where it departs from `apps/heavy-list/SPEC.md`:

## Structure

- `src/App.tsx`: the top bar and one `List` (UICollectionView / RecyclerView) of all 10,000 messages. A
  `createListDataSource` is filled with `replaceData` before the first render, with one row type and
  `isContentEqualByType` comparing the message object. `estimatedItemSize={160}`, as the Exact and Expo ports.
- `src/MessageRow.tsx`: the row. Plain `View`/`Text`/`Image` with flex layout; photo grids are sized with
  `aspectRatio` and `flex` factors (no window width), like the Exact port's CSS. Each photo is an `Image` filling
  a clipping `View`: on Android an `Image` alone draws its cover-scaled bitmap past its own bounds, so in a
  2-photo row one photo covered part of the other.
- `src/data/messages.ts`: imports `messages.json` (6.8 MB), which the NitroUI bundler puts in the JS bundle.
- `src/data/images.ts`: one static `import` per JPEG (104), so the bundler packages each one as a native image
  resource and hands back an `ImageLoader`. The JPEGs and `messages.json` are copied in by
  `apps/heavy-list/prepare.sh` and are git-ignored; this file is committed.

## Gaps against the spec

- **Rich text (the large one).** NitroUI 0.2.1's `Text` is one `Label` with one style: `fontSize`, `fontWeight`,
  `color`, `font`, `lineHeight`, `numberOfLines`. It takes only string children; there is no nested `Text`, no
  attributed string, no italic, no underline, no monospaced system font and no inline background. A paragraph is
  therefore one `Text` with its runs joined, in the base style (16 regular, black). Bold, italic, code (monospace
  and #F2F2F7 fill), link (blue, underlined), mention (blue semibold) and tag (purple) styling are all missing.
  This makes NitroUI's text cheaper than the other two ports': one plain string per paragraph instead of an
  attributed one. Closing it needs a native rich-text view, and an app-local one is not possible without patching
  `nitro-ui-renderer`: the measuring `LayoutNode(measure:)` initializer that `HybridLabel` uses is `internal`.
- **Quote bar**: NitroUI has no per-side border, so the 3-pt #C7C7CC bar is a 3-pt `View` beside the content in a
  row clipped to radius 8. Same look.
- **Row accessibility label** (`"<author>, <time>"`): NitroUI 0.2.1 has no accessibility props. Not set.
- **Relative times are static** and **live mode is not implemented** (`Live: off` is a fixed label).
- **Image decode**: `Image` with an `ImageLoader` decodes at the view's measured size (`decodeSize` default
  `view`) and drops the bitmap when the view leaves the screen. The #E5E5EA background is the placeholder.
- **First author label on Android**: the first row's semibold author ("Ava") shows as "A…". It is measured a
  little narrower than it draws (as if with regular-weight metrics) on the first semibold label of the process;
  later rows are right. iOS is not affected. Not worked around.
- **Hairline**: 0.5 pt, as in `apps/feed/nitroui` (no display scale available to app code).

## Test id and marker

- `messages` (the list): set on the full-size `View` that wraps the `List` through `Modules/TestID`, because
  `List` takes no `ref` (see `apps/feed/nitroui/BENCH_NOTES.md`). Flings on it reach the list.
- `FullyDrawn`: the first bound row's `useLayoutEffect`, then one frame (iOS) or two (Android), once per process
  (`src/bench/markers.ts`, the feed's code). It does not wait for images to decode.
