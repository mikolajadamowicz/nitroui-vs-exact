# heavy-list / expo: benchmark notes

Expo SDK 58 (`expo` 58.1.0), React Native 0.88.1, `@expo/ui` 58.0.30, `expo-image` 58.0.19, Hermes, New
Architecture. Continuous Native Generation as in `apps/feed/expo` (`ios/`, `android/` generated and gitignored),
app id `com.bench.heavylist.expo`, minSdk 31, arm64-v8a only.

## Shape

- `App.tsx`: `SafeAreaProvider` and `src/HeavyList`, which Metro resolves per platform.
- `src/HeavyList.ios.tsx`: Exact's `vendor/exact/bench/heavy-list/expo/App.tsx` (the `@expo/ui` SwiftUI port),
  with the `messages` accessibility id on the `List`, the `FullyDrawn` marker, and without its live mode and
  `BENCH_START_INDEX` (and so without its `bench-env` module). Its README lists what `@expo/ui` cannot express;
  those gaps are unchanged (`apps/heavy-list/SPEC.md`).
- `src/HeavyList.android.tsx`: new. The vendor port is SwiftUI-only, so Android uses `@expo/ui`'s Jetpack Compose
  components: one `Host`, a `LazyColumn` with one `LazyColumn.Items` (`data`, `keyExtractor`, a row render
  function, recycling on, `estimatedItemSize={160}`), which is the same recycling API as SwiftUI's
  `List.ForEach`. Rows are `Row`/`Column`/`Box` with modifiers; a paragraph is one `Text` whose nested `Text`s
  are the runs (Compose builds one `AnnotatedString`, so code background and link underline do render here);
  chips wrap in a `FlowRow`. The quote bar is the bar colour behind the box with the #F2F2F7 fill starting 3 dp
  in (modifier order). The FlashList approach of `apps/feed/expo` was not needed.
- `src/data.ts`: types, colours, relative time and photo frames, shared by both screens. `messages.json` is
  imported, so Metro inlines it into the Hermes bundle.
- `src/images.ts`: one `require` per JPEG (104), as the vendor port.
- `src/markers.ts`: `FullyDrawn`.

## Marker

`FullyDrawn`: the first message row's `useLayoutEffect`, then one `requestAnimationFrame`, once per process. In
`@expo/ui`'s recycled lists a slot shows a placeholder until JavaScript renders its row, so the first row's layout
effect is the first commit with data. Like the feed app's FlashList `onLoad` + rAF, the mark can land within about
a frame of the first painted rows (the UI-thread mount is asynchronous). It does not wait for images.

## Android-only gaps

- The header row aligns author and time to the bottom: Compose `Row` here offers top/center/bottom, no baseline.
- The link card's 0.5 border is a rectangle clipped at the rounded corners (`border` takes no shape).

## Build note

The Android build needs Jetpack Compose's Gradle plugin and Compose libraries that no other app in this repo used,
so the first build downloads them into the Gradle cache. On a network that intercepts TLS, Gradle's JDK may not
trust the proxy's certificate (`PKIX path building failed`). Point it at a copy of the JDK's `cacerts` with the
proxy's CA imported, for that first build only:
`JAVA_TOOL_OPTIONS="-Djavax.net.ssl.trustStore=<store> -Djavax.net.ssl.trustStorePassword=changeit"`, with
`--no-daemon` or a stopped daemon, since a running daemon keeps its old options. macOS's
`-Djavax.net.ssl.trustStoreType=KeychainStore` is not enough: it drops the JDK's public roots, so hosts the proxy
does not intercept (dl.google.com) fail instead.
