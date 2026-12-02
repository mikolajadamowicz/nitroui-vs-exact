# NitroUI feed: benchmark notes

NitroUI 0.2.1 (latest on npm as of 2026-12-02). Places where the implementation differs from
`apps/feed/SPEC.md`, or where it needed more than the stock SDK.

## Accessibility ids: NitroUI has no testID prop

NitroUI 0.2.1 has no `testID`, `accessibilityIdentifier` or other accessibility prop on any component,
and no tab bar item id option in `nitro-ui-navigation`. I checked the public types, the Swift/Kotlin
sources and the docs. The ids come from an app-local Nitro module instead, `Modules/TestID`
(`app-testid`), called through ref callbacks (`src/bench/testID.ts`):

- iOS: `UIView.accessibilityIdentifier`.
- Android: an `AccessibilityDelegate` that sets `AccessibilityNodeInfo.viewIdResourceName`. UiAutomator
  reports this as `resource-id`, so `By.res("row-0")` matches. React Native's `testID` works the same way.
  `View.tag` is left alone because the renderer uses it.
- Tab bar buttons (`tab-feed`, `tab-form`, `tab-stress`): `setTabBarTestIDs` finds the native tab bar
  (iOS: `UITabBarController` → `UITabBarItem.accessibilityIdentifier`; Android: Material
  `BottomNavigationView` item views) from a view inside the Feed tab. It retries on later frames until
  the tab bar is attached.
- `List` takes no `ref`, so `feed-list` and `stress-list` sit on a full-size `View` that wraps the
  `List`. Flings and swipes on that element reach the list.
- The ids are set from ref callbacks after mount. That is one extra synchronous native call per mounted
  or rebound row (cheap, but stock NitroUI doesn't pay it).
- `apps/hello/nitroui` is not changed. Its greeting `Text` can't get the id `greeting` without adding
  a native module or patching `nitro-ui-renderer`. That means a dependency and native change in hello,
  so that app needs a separate decision.

## Markers

The `mark()` module is the shared package `packages/marker-nitroui` (`app-benchmarker`). It is linked
as a Bun workspace member (`"workspaces": [..., "../../../packages/marker-nitroui"]`,
`"app-benchmarker": "workspace:*"`). The NitroUI CLI finds it as a `bare` Nitro dependency and
generates its bindings into `packages/marker-nitroui/nitrogen/generated`, which is git-ignored.
`bun install` in this app also creates `packages/marker-nitroui/node_modules/nitro-core`, a symlink
into this app's store.

When each marker fires (`src/bench/markers.ts`, `afterNextFrame`):

- iOS: one `requestAnimationFrame` (CADisplayLink). React commits and List cell binding go into the
  current run-loop Core Animation commit, so the next display-link tick comes after it.
- Android: two `requestAnimationFrame`s. NitroUI's rAF is a Choreographer frame callback, which runs
  before that frame's traversal (layout, RecyclerView binding, draw). A single rAF can fire before the
  change is drawn. Two rAFs make sure it has been drawn, but can add up to one frame (about 8–16 ms)
  of extra delay.

Per marker:

- `FullyDrawn`: from the first feed row's `useLayoutEffect`. The cell is being bound with real item
  data, inside the List's synchronous `flushSync` cell render. Then `afterNextFrame`, once per process.
  The NitroUI README also recommends signalling readiness from a mounted row. On Android it also calls
  `Activity.reportFullyDrawn()`. It doesn't wait for avatar bitmaps to decode.
- `DetailShown`: from Detail's `useLayoutEffect`, after its content is committed to native views, then
  `afterNextFrame`. It fires once per Detail mount, during the push transition, not after it ends.
- `StressDone`: after `dataSource.replaceData(...)` in the button handler, then `afterNextFrame`.
  NitroUI has no public "snapshot applied" callback (`ListView.applySnapshot`'s `onApplied` is
  internal to `List`). So this marks the frame after the change, not a confirmed native apply. On
  Android, the List applies the snapshot in a posted Handler message: DiffUtil runs on the main
  thread, then RecyclerView binds in the next traversal. On a slow device, a 10k DiffUtil running past
  the first rAF still blocks the main thread, so the second rAF runs after it.
- iOS signposts: `os_signpost` needs a `StaticString` name, so the three spec markers have fixed
  names. Any other name is logged as signpost `BenchMark` with the marker in the message.
- iOS Darwin notification: posted with `CFNotificationCenterPostNotification` on
  `CFNotificationCenterGetDarwinNotifyCenter()`. This is the CoreFoundation front end to
  `notify_post` and delivers the same `com.bench.marker.<name>` notification. It is used because it
  doesn't depend on the `notify.h` module import in Swift.
- Android Activity: found with NitroUI's documented `NitroActivityInitializer` hook
  (`nitroUI.android.activityInitializer` in the module's package.json), which keeps a weak reference.

## Other differences

- Hairline separator: 0.5 pt. NitroUI exposes the display scale only on `Window.screen`, which
  `registerApp` doesn't give to app code.
- Tab icons: SF Symbols on iOS. On Android the starter's two SVGs are reused, because the spec only
  defines labels.
- Data loading: `import items from './data/items-1k.json'`, which the NitroUI bundler bundles. Feed
  items go into a `createListDataSource` with `replaceData` before the first render.
- Stress operations each call `replaceData(items)` (not animated), with `isContentEqualByType`
  comparing labels. Unchanged rows aren't rebound, the swap becomes a move, and rows have a fixed
  `height: 44`.
- Form: `TextInput` is uncontrolled in NitroUI. Submit clears with `ref.setText('')` and resets
  state, because `setText` doesn't emit change events.
