# Nemo Android APK & Google Play Store Release Guide

Because Java JDK / Android SDK are not installed locally on this PC, the easiest **100% free** way to compile your signed Android `.apk` and Play Store `.aab` is **Expo EAS Build (Free Tier)** in the cloud.

> **Important Production Prerequisite:**
> Android release builds block plain `http://192.168.x.x:4000` URLs by default and require a public **HTTPS** backend URL so anyone who installs your APK or downloads from Play Store can reach your API.
>
> 1. Deploy `server/` for free over HTTPS (for example on **Render**, **Railway**, or **Fly.io**) with the environment variables from `server/.env`.
> 2. Replace `https://your-nemo-api.onrender.com` in `app/eas.json` (`preview` and `production` `EXPO_PUBLIC_API_URL`) with your live HTTPS server URL.
> 3. Replace `support@nemo-finance.example` in `playstore/privacy-policy.html` and host `playstore/privacy-policy.html` for free on **Netlify Drop** or **GitHub Pages**.

---

## Step 1: Create a Free Expo Account & Initialize EAS

Run in `d:\nemo-project\app`:

```powershell
npx eas-cli login
npx eas-cli init
```

- `eas init` links the project to your free Expo account and writes `extra.eas.projectId` into `app/app.json`.
- If `com.nemo.app` is already taken on Google Play Store, change `android.package` in `app/app.json` (for example to `com.yourname.nemofinance`) before building.

---

## Step 2: Build a Free Shareable Android APK

Run in `d:\nemo-project\app`:

```powershell
npx eas-cli build -p android --profile preview
```

- When prompted to generate a new Android Keystore, choose **Yes** (EAS generates and securely stores it for free).
- Wait for the cloud build to finish; Expo will output a direct download link and QR code for the `.apk` file.
- You can download and install this `.apk` on any Android phone for free (no Google Play Developer account required).

---

## Step 3: Build the Google Play Store Bundle (`.aab`)

Google Play Store requires an **Android App Bundle (`.aab`)**, configured in the `production` profile of `app/eas.json`:

```powershell
npx eas-cli build -p android --profile production
```

Download the generated `.aab` file when the build finishes.

---

## Step 4: Upload to Google Play Console

> Note: Google charges a one-time **$25 USD** developer registration fee for a Google Play Console account; all Expo EAS builds and static privacy policy hosting are free.

1. Open [Google Play Console](https://play.google.com/console) and click **Create app**.
2. Fill in the **Main store listing** using `playstore/STORE_LISTING.md`.
3. Upload the generated Play Store graphics:
   - App icon (`512×512`): `playstore/icon-512.png`
   - Feature graphic (`1024×500`): `playstore/feature-graphic.png`
   - Screenshots: add 4–8 phone screenshots (`1080×1920` or 9:16) of the running app.
4. Complete **App content**:
   - Paste your hosted `privacy-policy.html` HTTPS URL.
   - Fill out **Data safety** and **Financial features** using the table in `playstore/STORE_LISTING.md`.
5. Go to **Testing → Internal testing** (or **Production**) → **Create new release** → upload your `.aab` file → **Save & publish**.
