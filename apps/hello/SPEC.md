# `hello` app

Each framework's **unmodified starter template**, with only these changes:

1. App id / bundle id set to `com.bench.hello.<framework>`.
2. Android: `minSdk 31`, `arm64-v8a` only (same for every framework).
3. Exact and Expo give the greeting text the accessibility id `greeting`. NitroUI 0.2.1 has no test-id prop
   (it would need a native module), so hello declares no ready step: startup is measured to the first frame (TTID).

No marker module, no data. It measures what each framework costs before any app code does real work:
time to first frame (TTID), idle memory, binary size and build time.

Templates differ (NitroUI: tabs + SVG logo; Exact: header + greeting from `app.ts`; Expo: a single `Text`).
That is intentional: this is "what you get from `create`". The `feed` app is the like-for-like comparison.
