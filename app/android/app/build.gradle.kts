plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "mn.mzzh.roadyouth"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {

        applicationId = "mn.mzzh.roadyouth"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

// A release build must know its API address. Fail the build clearly instead of shipping an app
// that cannot reach the server: flutter build apk --release --dart-define=API_URL=https://...
tasks.matching { it.name == "compileFlutterBuildRelease" }.configureEach {
    doFirst {
        val defines = (project.findProperty("dart-defines") as String?).orEmpty()
            .split(",")
            .filter { it.isNotBlank() }
            .map { String(java.util.Base64.getDecoder().decode(it)) }
        if (defines.none { it.startsWith("API_URL=") && it.length > "API_URL=".length }) {
            throw GradleException("ROAD YOUTH: release build needs --dart-define=API_URL=https://... (see app/README.md)")
        }
    }
}
