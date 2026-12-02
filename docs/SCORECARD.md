# Qualitative scorecard

Filled in by hand after implementing the apps. Facts first; scores (1–5) only where a reasoned judgement is possible.

| Area | NitroUI | Exact | Expo (RN) |
|---|---|---|---|
| Maturity / stability | 0.2.x, released on npm | pre-1.0, "changes daily", build from checkout | stable, SDK cadence |
| Platforms | iOS, Android | Web, macOS, iOS, Android, Linux (+ early Windows) | iOS, Android, Web |
| Authoring | React + TS | Contract DSL + TS/Rust | React + TS |
| Native modules | Nitro modules (Swift/Kotlin) | Exact module packages (Swift/Kotlin), hatches | Expo Modules API, TurboModules |
| Ecosystem reuse | React libraries without RN deps | none from RN/Flutter | full RN ecosystem |
| Test ids / automation | none built in (needed a native module) | `testId=` | `testID` |
| Look & feel | UIKit / Android Views | UIKit; Android custom-drawn Material 3 | UIKit / Android Views |
| Accessibility (spot check) | TODO | TODO | TODO |
| Docs quality | TODO | TODO | TODO |
| Dev reload (measured by hand) | TODO | TODO | TODO |
| LOC for `feed` (`cloc apps/feed/<fw>` excluding generated) | TODO | TODO | TODO |
