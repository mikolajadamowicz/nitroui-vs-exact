plugins { id("com.android.application") }

android {
  namespace = "com.bench.stub"
  compileSdk = 36
  defaultConfig {
    applicationId = "com.bench.stub"
    minSdk = 31
    targetSdk = 36
  }
  buildTypes {
    create("benchmark") {
      initWith(getByName("release"))
      signingConfig = signingConfigs.getByName("debug")
      matchingFallbacks += listOf("release")
    }
  }
}
