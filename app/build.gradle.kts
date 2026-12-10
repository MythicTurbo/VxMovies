plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "dev.mythic.vxmovies"
    compileSdk = 34

    defaultConfig {
        applicationId = "dev.mythic.vxmovies"
        // 22 covers every Fire TV Stick still in use (Fire OS 5 and newer).
        minSdk = 22
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    // A fixed key so each new build installs over the old one and keeps the site's logins and settings.
    signingConfigs {
        create("release") {
            storeFile = file("release.keystore")
            storePassword = "cinejoytv"
            keyAlias = "cinejoy"
            keyPassword = "cinejoytv"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    // The skin, logos and ad list in ../skin are shared with the Windows app.
    sourceSets["main"].assets.srcDirs("src/main/assets", "../skin")
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!*.py:!*.src.js:!lockup.svg"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    // addDocumentStartJavaScript: the skin runs before the page draws, so the old theme never flashes.
    implementation("androidx.webkit:webkit:1.8.0")
}
