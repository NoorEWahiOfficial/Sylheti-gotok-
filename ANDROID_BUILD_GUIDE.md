# SYLHETI GHOTOK — Complete Android APK & AAB Build Guide

> **Honest Build Status Notice:** This cloud workspace container has Node.js 22 and npm, so the **complete real Capacitor 7 Android native project (`android/`)**, icons, splash screens, `AndroidManifest.xml`, native back-button/lifecycle/network bridge, release signing Gradle setup, and GitHub Actions workflow (`.github/workflows/build-android.yml`) have all been generated and synced. However, this container does **not** include the Java JDK, Android SDK, or Gradle runtime, so the final compiled `.apk` and `.aab` binaries must be produced by **GitHub Actions** (recommended, zero local setup!) or locally in **Android Studio**.

---

## 1. What Is Already Configured in This Project
- **Permanent Package ID:** `com.sylhetighotok.app`
- **App Name:** `Sylheti Ghotok`
- **Version:** `versionName "2.0.0"`, `versionCode 2`
- **SDK Targets:** `minSdkVersion 23` (Android 6.0+), `compileSdkVersion 35`, `targetSdkVersion 35`
- **Live Secure Backend:** `https://untitled-30397723468.asia-south1.run.app` (HTTPS only, `usesCleartextTraffic="false"`)
- **Capacitor 7 Native Plugins Synced:**
  - `@capacitor/app` (hardware back button + app resume lifecycle)
  - `@capacitor/camera` (direct camera / gallery profile photo support)
  - `@capacitor/keyboard` (`adjustResize` / body resize on forms & AI chat)
  - `@capacitor/network` (real-time offline banner detection)
  - `@capacitor/splash-screen` (crimson `#9E1B32` & gold emblem splash screen)
  - `@capacitor/status-bar` (crimson status bar matching branding)
- **Adaptive Launcher Icons & Splash Screens:** Generated across `mdpi`, `hdpi`, `xhdpi`, `xxhdpi`, `xxxhdpi` plus portrait/landscape splash screens in `android/app/src/main/res/`.
- **Offline Fallback Page:** `public/offline.html` (branded Bangla/English retry screen if launched without internet).
- **Zero Hardcoded Secrets:** Release signing reads strictly from `android/keystore.properties` or environment variables (`ANDROID_KEYSTORE_*`). Both `*.jks`, `*.keystore`, and `android/keystore.properties` are ignored in `.gitignore`.

---

## 2. Create Your Production Release Signing Key (One-Time, Keep Safe!)
> **Important:** Never use debug signing for a final release, and **never** commit your `.jks` keystore file or passwords to GitHub. Back up the keystore safely — losing it prevents updating the app on Google Play or over existing installs.

Run this on any computer with Java installed:
```bash
keytool -genkeypair -v \
  -keystore sylheti-ghotok-release.jks \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias sylhetighotok
```

Encode it to Base64 for GitHub Actions (macOS/Linux):
```bash
base64 -w 0 sylheti-ghotok-release.jks   # Linux
base64 -i sylheti-ghotok-release.jks | tr -d '\n'  # macOS
```
(On Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("sylheti-ghotok-release.jks")) | Set-Clipboard`)

---

## 3. Build & Download Release APK + AAB via GitHub Actions (Recommended)
1. Push this project to a **private GitHub repository** (use the **GitHub** button in AI Studio chat).
2. In your GitHub repo go to **Settings → Secrets and variables → Actions → New repository secret**, and add these 4 secrets:
   - `ANDROID_KEYSTORE_BASE64` — Base64 output from step 2
   - `ANDROID_KEYSTORE_PASSWORD` — keystore password
   - `ANDROID_KEY_ALIAS` — `sylhetighotok`
   - `ANDROID_KEY_PASSWORD` — key password
3. Go to the **Actions** tab → select **"Build Sylheti Ghotok Android APK & AAB"** → click **Run workflow**.
4. Wait ~4–6 minutes until the job finishes green.
5. Scroll down to **Artifacts** and download:
   - **`sylheti-ghotok-release-apk`** — installable `.apk` for Android phones
   - **`sylheti-ghotok-release-aab`** — `.aab` bundle for **Google Play Console** (built directly from Android source, NOT converted from APK!)

### How to Install the Downloaded APK on Your Android Phone
1. Unzip `sylheti-ghotok-release-apk.zip` on your phone or transfer the `.apk` file via USB/Drive.
2. Tap the `.apk` file to install.
3. If Android asks, enable **"Install unknown apps"** for your File Manager/Chrome for this one install.
4. Open **Sylheti Ghotok** from your home screen!

---

## 4. Build Locally in Android Studio (Alternative)
```bash
npm install
npm run android:prepare   # runs vite build + npx cap sync android
cp android/keystore.properties.example android/keystore.properties
# Edit android/keystore.properties with your real keystore path & passwords
cd android
./gradlew assembleRelease bundleRelease
```
Outputs:
- **APK:** `android/app/build/outputs/apk/release/app-release.apk`
- **AAB:** `android/app/build/outputs/bundle/release/app-release.aab`

---

## 5. Android Permissions Explained
| Permission | Why It Is Needed |
| --- | --- |
| `INTERNET` | Connects to the secure HTTPS Sylheti Ghotok backend, biodata DB, and AI assistant |
| `ACCESS_NETWORK_STATE` | Detects offline state to show the Bangla/English offline banner |
| `CAMERA` (optional) | Lets users take a profile photograph directly inside the app (`required="false"`) |
| `READ_MEDIA_IMAGES` | Gallery photo selection on Android 13+ |
| `READ_EXTERNAL_STORAGE` (maxSdk 32) | Gallery & CV PDF upload compatibility on Android 6–12 |
| `POST_NOTIFICATIONS` | Optional notification readiness on Android 13+ (requires Firebase `google-services.json` for push) |

---

## 6. External Credentials Checklist (Required for Optional Features)
- **Google / Gmail Sign-In:** Currently shows an honest setup notice until `GOOGLE_OAUTH_CLIENT_ID` is configured on the backend server. When enabling Google OAuth for Android/Web, add:
  - Authorized origin: `https://untitled-30397723468.asia-south1.run.app`
  - Android package ID: `com.sylhetighotok.app`
  - SHA-1 & SHA-256 fingerprints from your release keystore (`keytool -list -v -keystore sylheti-ghotok-release.jks -alias sylhetighotok`)
- **Push Notifications (FCM):** Place your Firebase `google-services.json` inside `android/app/` (the Gradle build automatically detects and enables it when present).
- **AI Assistant:** Requires server-side `GEMINI_API_KEY` on the live Cloud Run backend (never placed inside the Android frontend).
- **Automated bKash PGW:** Currently manual TrxID verification (`manual` mode); PGW checkout requires bKash merchant API credentials on the backend.

---

## 7. Honest Verification Status
- **Verified in this environment:**
  - `npm run lint` (`tsc --noEmit`)
  - `npm run build` (Vite + PWA production build)
  - `npx cap sync android` (Capacitor 7 native project & 6 plugins synced)
  - All `android/` configs, icons, splash screens, `AndroidManifest.xml`, release signing Gradle logic, and `.github/workflows/build-android.yml` written and checked
- **Pending on-device / CI verification (requires Android SDK / GitHub Actions):**
  - Gradle compilation of `app-release.apk` and `app-release.aab`
  - Physical Android phone tests: launch splash, back button, camera/gallery upload, keyboard resize, Bangla rendering across OEM phones, Google login (after OAuth setup), and FCM push (after `google-services.json` setup).
