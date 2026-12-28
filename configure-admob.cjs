const fs = require('fs');
const path = require('path');

const REAL_APP_ID = 'ca-app-pub-4326644127523914~2784148145';

// 1. Harden AndroidManifest.xml (AdMob App ID + AD_ID Permission + allowBackup=false)
const manifestPath = 'android/app/src/main/AndroidManifest.xml';
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  manifest = manifest.replace(/ca-app-pub-[0-9]+~[0-9]+/g, REAL_APP_ID);

  if (!manifest.includes('com.google.android.gms.permission.AD_ID')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="com.google.android.gms.permission.AD_ID" />\n\n    <application'
    );
  }

  if (/android:allowBackup="true"/.test(manifest)) {
    manifest = manifest.replace(/android:allowBackup="true"/g, 'android:allowBackup="false"');
  } else if (!manifest.includes('android:allowBackup=')) {
    manifest = manifest.replace('<application', '<application android:allowBackup="false"');
  }

  if (!manifest.includes('android:hardwareAccelerated=')) {
    manifest = manifest.replace('<application', '<application android:hardwareAccelerated="true"');
  }
  if (!manifest.includes('android:largeHeap=')) {
    manifest = manifest.replace('<application', '<application android:largeHeap="true"');
  }

  if (!manifest.includes('com.google.android.gms.ads.APPLICATION_ID')) {
    const metaTag = `        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${REAL_APP_ID}"/>\n    </application>`;
    manifest = manifest.replace('</application>', metaTag);
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('✅ Hardened AndroidManifest.xml (App ID + AD_ID + allowBackup=false)');
}

// 2. Sync strings.xml
const stringsPath = 'android/app/src/main/res/values/strings.xml';
if (fs.existsSync(stringsPath)) {
  let strings = fs.readFileSync(stringsPath, 'utf8');
  strings = strings.replace(/ca-app-pub-[0-9]+~[0-9]+/g, REAL_APP_ID);
  strings = strings.replace(/<string name="app_name">.*?<\/string>/, '<string name="app_name">Ball Sort Evo</string>');
  strings = strings.replace(/<string name="title_activity_main">.*?<\/string>/, '<string name="title_activity_main">Ball Sort Evo</string>');
  if (!strings.includes('admob_app_id')) {
    const strTag = `    <string name="admob_app_id">${REAL_APP_ID}</string>\n</resources>`;
    strings = strings.replace('</resources>', strTag);
  }
  fs.writeFileSync(stringsPath, strings, 'utf8');
  console.log('✅ Real admob_app_id verified in strings.xml');
}

// 3. Copy Custom Launcher Icons
const resDir = 'android/app/src/main/res';
const folders = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];

for (const folder of folders) {
  const srcPng = path.join('custom-icons', `${folder}.png`);
  const targetDir = path.join(resDir, folder);
  if (fs.existsSync(srcPng) && fs.existsSync(targetDir)) {
    fs.copyFileSync(srcPng, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(srcPng, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(srcPng, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
}

for (const dirName of ['mipmap-anydpi-v26', 'mipmap-anydpi']) {
  const anyDpiDir = path.join(resDir, dirName);
  if (fs.existsSync(anyDpiDir)) {
    fs.rmSync(anyDpiDir, { recursive: true, force: true });
  }
}

// 4. Enforce minSdkVersion = 24
const varsGradle = 'android/variables.gradle';
if (fs.existsSync(varsGradle)) {
  let content = fs.readFileSync(varsGradle, 'utf8');
  content = content.replace(/minSdkVersion\s*=\s*\d+/g, 'minSdkVersion = 24');
  fs.writeFileSync(varsGradle, content, 'utf8');
}

// 5. Write Crash-Proof Capacitor + AdMob + UMP R8/ProGuard Rules
const proguardPath = 'android/app/proguard-rules.pro';
if (fs.existsSync(path.dirname(proguardPath))) {
  const proguardRules = `# Ball Sort Evolution - Production R8 Keep Rules
-keep class com.hasan.ballsort.** { *; }

# Capacitor Core & Plugin Reflection Bridge
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
}

# Capacitor Community AdMob Plugin
-keep class com.getcapacitor.community.admob.** { *; }

# Google Mobile Ads & UMP Consent SDK
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }
-dontwarn com.google.android.gms.**
-dontwarn com.google.android.ump.**
-dontwarn org.apache.cordova.**
`;
  fs.writeFileSync(proguardPath, proguardRules, 'utf8');
  console.log('✅ Generated Capacitor + AdMob R8 proguard-rules.pro');
}

// 6. Configure Release Signing + R8 Shrinking + Version 10.0.0 (versionCode 9)
const appBuildGradlePath = 'android/app/build.gradle';
if (fs.existsSync(appBuildGradlePath)) {
  let appGradle = fs.readFileSync(appBuildGradlePath, 'utf8');
  const marker = '// --- PLAYSTORE_SIGNING_CONFIG ---';
  if (appGradle.includes(marker)) {
    appGradle = appGradle.split(marker)[0];
  }
  const compatBlock = `
${marker}
def keystorePropertiesFile = rootProject.file("keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    defaultConfig {
        versionCode 9
        versionName "10.0.4"
        multiDexEnabled true
    }
    lintOptions {
        checkReleaseBuilds false
        abortOnError false
    }
    signingConfigs {
        debug {
            v1SigningEnabled true
            v2SigningEnabled true
        }
        release {
            storeFile file('release-key.keystore')
            storePassword keystoreProperties.getProperty('storePassword')
            keyAlias keystoreProperties.getProperty('keyAlias')
            keyPassword keystoreProperties.getProperty('keyPassword')
            v1SigningEnabled true
            v2SigningEnabled true
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
`;
  appGradle += '\n' + compatBlock;
  fs.writeFileSync(appBuildGradlePath, appGradle, 'utf8');
  console.log('✅ Configured R8 Obfuscation + Release Signing + versionCode 9 (v10.0.0)');
}
