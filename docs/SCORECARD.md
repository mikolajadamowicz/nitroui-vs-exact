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
| Accessibility (spot check) | no accessibility props in 0.2.1 (no label, role or identifier); native controls keep their defaults, and ids needed an app-local Nitro module | iOS: `testId` becomes `accessibilityIdentifier` and `aria-label` works; Android: `testId` is not in the accessibility tree, so UiAutomator can't find views | RN `testID` and `accessibility*` props on both platforms |
| Docs quality | package READMEs only (about 770 lines across cli, renderer, glass and navigation; none for core); the types and sources answer most questions | 232 Markdown files in the checkout (`docs/`, recipes, grammar), written for agents and humans; detailed but spread out and changing with the code | full public docs site, guides and API reference |
| Dev reload (measured by hand) | not measured | not measured | not measured |
| LOC for `feed` (non-blank lines, excluding generated, data and docs) | 431 app + 48 bench glue + 244 `TestID` module (Swift, Kotlin, TS) | 210 (`app.contract` + `app.ts`), plus 42 in `app.test.contract` | 352 |

LOC was counted with `grep -v '^\s*$' | wc -l` over the tracked sources (`cloc` is not installed here). Exact's line count is lower partly because the Contract DSL states layout, data binding and test ids in one place. NitroUI's extra 244 lines exist only because 0.2.1 has no test id prop.

Dev reload was not timed in this run: it needs someone driving each dev server by hand, and the run on 2026-12-03 was unattended.
