# হিসাবখাতা (Expense Track) — Web, Tablet, Android & iOS

Bilingual (Bangla / English) Personal & Business Finance Tracker with **real-time Google Sign-In + Cloud Firestore sync** across **Desktop Web**, **Tablet**, **Android**, and **iOS**.

## Two App Editions (One Codebase)

This project builds **two distinct app flavors** sharing the same Google account and Firestore cloud database:

1. **Personal Edition (`VITE_APP_EDITION=personal`)**
   - Clean, focused Personal Finance tracker (`হিসাবখাতা ব্যক্তিগত`).
   - Tracks personal income, expenses, transfers, wallets (Cash, bKash, Nagad, Card, Bank), and monthly budget.
2. **Full Edition (`VITE_APP_EDITION=full`, default)**
   - Includes **Personal + Business + Combined Both** with the 3-way scope switcher, Business Buy/Sell trade tracking, customer/supplier credit ledger, profit calculation, and Business → Personal Owner Allowance.

Because both editions read and write to `/users/{uid}/expenses`, any personal transaction added on PC Web, Tablet, Android APK, or iOS app syncs instantaneously across every device signed into the same Google account.

## Project Structure

```text
├── .github/workflows/
│   ├── ci-web.yml           # Builds Personal & Full Web bundles
│   └── build-mobile.yml     # Builds Personal & Full Android APKs + iOS IPAs + Releases
├── public/                  # PWA manifest & app icon
├── src/
│   ├── components/
│   │   ├── layout/          # DesktopSidebar, TopHeader, FloatingBottomDock, BusinessQuickBanner
│   │   └── ...              # Feature cards, charts, ledger, trade & transaction modals
│   ├── config/
│   │   ├── edition.ts       # Personal vs Full edition flags & metadata
│   │   └── ledgerRegistry.ts
│   ├── i18n/                # Bangla & English translations
│   ├── platform/            # Capacitor native bridge (StatusBar + Android Back button)
│   ├── services/            # Firestore real-time listeners & mutations
│   ├── types/               # Shared TypeScript models & blueprint constraints
│   └── utils/               # Math, currency formatting, CSV export
├── capacitor.config.ts      # Dynamic appId/appName per edition (Personal vs Full)
├── firestore.rules          # Hardened Firestore security rules
└── firebase-blueprint.json  # Data model schema
```

## Local Development & Builds

- **Run Web Dev Server (port 3000)**:
  ```bash
  npm install
  npm run dev
  ```
- **Build Web App (Full Edition)**:
  ```bash
  npm run build:full
  ```
- **Build Web App (Personal-Only Edition)**:
  ```bash
  npm run build:personal
  ```

## GitHub Actions: Automatic APK, IPA & Web Builds

Push this repository to GitHub to run both workflows automatically under the **Actions** tab:

1. **Downloadable Artifacts on Every Push / Manual Run**:
   - `hishabkhata-personal-android-apk` (`hishabkhata-personal-android.apk`)
   - `hishabkhata-full-android-apk` (`hishabkhata-full-android.apk`)
   - `hishabkhata-personal-ios-ipa` (`hishabkhata-personal-ios.ipa`)
   - `hishabkhata-full-ios-ipa` (`hishabkhata-full-ios.ipa`)
   - `hishabkhata-personal-web` and `hishabkhata-full-web`
2. **Release Page Downloads**:
   - Push a version tag (e.g. `git tag v1.0.0 && git push origin v1.0.0`) to automatically publish a **GitHub Release** with both Personal and Full APKs/IPAs attached.
3. **Optional Firebase Native Secrets** (Repository Settings → Secrets and variables → Actions):
   - `ANDROID_GOOGLE_SERVICES_JSON_BASE64`: Base64-encoded `google-services.json` from Firebase Console if adding native Android Firebase configuration.
   - `IOS_GOOGLE_SERVICE_INFO_PLIST_BASE64`: Base64-encoded `GoogleService-Info.plist` for iOS.
