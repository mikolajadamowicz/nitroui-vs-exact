# `hello` app

Each framework's **unmodified starter template**, with only these changes:

1. App id / bundle id set to `com.bench.hello.<framework>`.
2. Android: `minSdk 31`, `arm64-v8a` only (same for every framework).
3. The main greeting text carries the accessibility id `greeting`, so the harness can detect that the first screen is up.

No marker module, no data. It measures what each framework costs before any app code does real work:
time to first frame (TTID), idle memory, binary size and build time.

Templates differ (NitroUI: tabs + SVG logo; Exact: header + greeting from `app.ts`; Expo: a single `Text`).
That is intentional: this is "what you get from `create`". The `feed` app is the like-for-like comparison.
