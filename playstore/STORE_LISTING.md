# Google Play Console Store Listing Copy

Copy and paste these fields into **Google Play Console → Store presence → Main store listing** and **App content**.

---

## 1. Main Store Listing

- **App name (max 30 chars):**
  `Nemo - Finance Companion`
- **Short description (max 80 chars):**
  `Track rupee spending, budgets, goals & bank PDFs with an AI finance companion.`
- **Full description (max 4000 chars):**
  ```text
  Meet Nemo, your calm and trustworthy personal finance companion built for clear rupee tracking, realistic monthly budgets, and honest insights from your own numbers.

  KEY FEATURES
  - Financial Overview: See what is left this month, income vs. spending, and clearly labeled projected spend estimates alongside your actual figures.
  - Fast Ledger & Filters: Record income or expenses in seconds, edit or delete entries anytime, and filter by category or period (7 days, this month, all).
  - Smart PDF Bank Statement Import: Upload a text-based PDF bank statement, watch Nemo extract and categorize rows, edit any amount or category before saving, and merge insights into your profile.
  - Budgets & Savings Goals: Set a monthly total budget and per-category limits with progress bars, track savings goals, top up with quick rupee actions, and celebrate milestones with Nemo.
  - Voice-Friendly Onboarding & Chat: Answer onboarding steps or ask questions with your voice or keyboard. Nemo parses your answers for review and never invents numbers.
  - Grounded AI Companion: Ask Nemo where your money is going, which categories are close to their limit, or how much you can safely save—answered strictly from your stored data.
  - Privacy First: Session tokens stay in encrypted device storage, all data is scoped strictly to your account, and you can clear chat history or delete your account anytime in Settings.
  ```
- **App category:** `Finance`
- **Tags:** `Personal finance`, `Budget tracker`, `Expense manager`
- **Graphics included in `playstore/`:**
  - App icon (`512 × 512` PNG): `playstore/icon-512.png`
  - Feature graphic (`1024 × 500` PNG): `playstore/feature-graphic.png`
  - Phone screenshots: Capture 4–8 screenshots (`1080 × 1920` or 9:16) on your device covering **Splash**, **Dashboard**, **Money**, **Budgets & Goals**, and **Nemo Chat**.

---

## 2. App Content & Data Safety Form Guide

- **Privacy Policy URL:** Host `playstore/privacy-policy.html` (e.g. via Netlify Drop or GitHub Pages) and paste its HTTPS URL.
- **Target Audience:** `18 and over` (Financial tracking app; no child-directed content).
- **Ads:** `No, my app does not contain ads`.
- **Financial Features Declaration:** Personal budgeting / expense tracker (does *not* issue loans, credit, crypto, or process payments directly).
- **Account Deletion URL / In-App Deletion:** Supported directly in-app via **Settings → Delete account** (`DELETE /auth/account`).

### Data Safety Answers
- **Does your app collect or share any of the required user data types?** `Yes`
- **Is all of the user data collected by your app encrypted in transit?** `Yes` (when backend is deployed over HTTPS)
- **Do you provide a way for users to request that their data is deleted?** `Yes` (in-app Delete account)

| Data Type | Collected | Shared | Purpose | Ephemeral / Optional |
| --- | --- | --- | --- | --- |
| Name | Yes | No | Account management, Personalization | Required on signup |
| Email address | Yes | No | Account management, Auth | Required |
| Financial info (user-entered budgets, income, expenses, statement rows) | Yes | No | App functionality, AI insights | Required for core features |
| Audio files (voice onboarding / chat mic) | Yes | Processed by AI transcription provider | App functionality | Optional, processed ephemerally |
| App interactions / chat prompts | Yes | Processed by AI provider (no ads) | App functionality | Optional |
| Device or other IDs (Expo push token) | Yes | No | Notifications | Optional |
