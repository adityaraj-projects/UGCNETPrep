# NETPrep – Phase 6 PWA Acceptance Audit Report

**Audit Scope:** `vite.config.ts`, `src/main.tsx`, `src/components/common/PwaStatusBar.tsx`, `index.html`, `public/` app icons, `dist/manifest.webmanifest`, `dist/sw.js`  
**Audit Method:** Direct code inspection + live headless Chromium Playwright verification against production `dist/` served over HTTP (`http://127.0.0.1:50696/`).

---

## 1. Custom Logo & App Icons Fixed

The user-provided NETPrep UGC NET & JRF 2027 logo was processed into clean, artifact-free icons (`public/`):
- **[pwa-192x192.png](file:///c:/Users/LALIT/Desktop/NETPrep/public/pwa-192x192.png)** (`192x192` PNG, `purpose: "any"`, 59,368 bytes — transparent outer rounded corners).
- **[pwa-512x512.png](file:///c:/Users/LALIT/Desktop/NETPrep/public/pwa-512x512.png)** (`512x512` PNG, `purpose: "any"`, 302,338 bytes — transparent outer rounded corners).
- **[pwa-maskable-512x512.png](file:///c:/Users/LALIT/Desktop/NETPrep/public/pwa-maskable-512x512.png)** (`512x512` PNG, `purpose: "maskable"`, 207,200 bytes — opaque `#F8FAFC` background with 82% centered emblem safe zone so Android adaptive masks never clip text or artwork).
- **[apple-touch-icon.png](file:///c:/Users/LALIT/Desktop/NETPrep/public/apple-touch-icon.png)** (`180x180` opaque RGB PNG for iOS Safari Add to Home Screen).

Also resolved duplicate precache entries found during initial `dist/sw.js` inspection by clearing redundant `includeAssets` in [vite.config.ts](file:///c:/Users/LALIT/Desktop/NETPrep/vite.config.ts) (`globPatterns` already precaches `public/*.png` & `public/*.svg`).

---

## 2. Technical PWA Checklist

| Check | Status | Verification Evidence |
|---|---|---|
| Manifest URL & JSON validity | **Verified** | `GET /manifest.webmanifest` -> HTTP `200`, `short_name: "NETPrep"`, `display: "standalone"`, `start_url: "/"` |
| Manifest icon delivery & dimensions | **Verified** | `/pwa-192x192.png`, `/pwa-512x512.png`, `/pwa-maskable-512x512.png` all served HTTP `200` `image/png` |
| iOS & Android PWA meta tags | **Verified** | `index.html` includes `viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-touch-icon.png`, dual light/dark `theme-color` |
| Service worker registration & control | **Verified** | `navigator.serviceWorker.ready` resolved (`activeState` activating -> `navigator.serviceWorker.controller === true` after reload); `sw.js` uses `skipWaiting()` & `clientsClaim()` (`registerType: 'autoUpdate'`) |
| Offline application shell | **Verified** | Chromium `context.set_offline(True)` + reload rendered `"NETPrep — UGC NET & JRF 2027 Preparation Ecosystem"` & visible `[role="status"]` offline alert banner |
| Reconnection handling | **Verified** | Restoring `set_offline(False)` cleared offline banner immediately (`reconnected_offline_banner_cleared: true`) |
| Supabase `NetworkOnly` enforcement | **Verified** | While offline under active SW control, `fetch('https://rafoyxeodoawqbdhfdgb.supabase.co/rest/v1/exam_cycles')` threw `TypeError: Failed to fetch` (zero cached Supabase REST/auth/answer data returned) |
| Private URL / answer-key non-caching | **Verified** | `dist/sw.js` only caches static shell (`14` entries) and Google Fonts (`netprep-fonts-cache`); `navigateFallbackDenylist` excludes `/rest/`, `/auth/`, `/storage/` and `^https://.*\.supabase\.co/.*` is `NetworkOnly` |

---

## 3. Functional PWA Tests (Honest Classification)

| # | Functional Scenario | Classification | Honest Notes & Evidence |
|---|---|---|---|
| 1 | **Desktop installation** | **Partially verified** | Manifest, icons, SW controller, and `beforeinstallprompt` listener (`PwaStatusBar.tsx`) verified in Chromium; native OS-level Chrome Install dialog click requires interactive non-headless desktop browser session. |
| 2 | **Android installation** | **Not tested** | Real physical Android device install & home-screen adaptive mask rendering cannot run inside Windows sandbox (`pwa-maskable-512x512.png` prepared per Android adaptive icon safe-zone spec). |
| 3 | **Standalone launch** | **Partially verified** | Manifest declares `"display": "standalone"` and `"start_url": "/"`; runtime window-mode launch pending physical device / non-headless install test. |
| 4 | **Offline shell** | **Verified** | Headless Chromium offline reload rendered full React SPA + offline status bar cleanly. |
| 5 | **Reconnection** | **Verified** | Chromium `online` event cleared offline status notice; mock simulator offline draft flush verified by `StudentMockSimulator.test.tsx` & `StudentPracticeSessionAutosave.test.tsx`. |
| 6 | **Service-worker update** | **Partially verified** | Static `dist/sw.js` confirms `self.skipWaiting()`, `clientsClaim()`, and `cleanupOutdatedCaches()`; multi-deploy live cache-bust transition not yet observed in production hosting. |
| 7 | **Auth session persistence** | **Partially verified** | `client.ts` enables `persistSession: true`, `autoRefreshToken: true`; live token refresh across reload verified by configuration inspection, pending live signed-in test. |
| 8 | **Mock timer behaviour during connectivity loss** | **Verified** | Countdown derives from server `expires_at` (`StudentMockSimulatorPage.tsx`), queues offline edits in `localStorage`, and auto-submits on reconnect/expiry (`StudentMockSimulator.test.tsx` `3/3` passed). |
| 9 | **Safe handling of private Supabase data** | **Verified** | Verified in Chromium that SW blocks caching of `*.supabase.co` responses (`NetworkOnly`). |
