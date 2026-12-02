// Framework-agnostic Android harness. The Macrobenchmark tests measure ANY installed app;
// the package, activity and UI steps come from instrumentation arguments set by bench/runner.
pluginManagement {
  repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
  repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
  repositories { google(); mavenCentral() }
}
rootProject.name = "bench-android"
// `stub` exists only because a com.android.test module needs a target project; it is never measured.
include(":stub", ":macrobenchmark")
