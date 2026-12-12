# Feloos — فلوس

A calm, card-based budget app in React Native (Expo). Arabic + English, Cairo font for Arabic,
EGP / SAR / AED / EUR only.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** on Android (Play Store). Phone and computer must be on the
same Wi-Fi; if the network blocks it, `npx expo start --tunnel`.

Web preview (same codebase, react-native-web):

```bash
npx expo start --web
# or a static build
npx expo export --platform web
```

## What is implemented

- Onboarding: language, country + currency (EG / SA / AE / DE only), name, optional sample data.
- Home: monthly spend hero, budget progress, month switcher, recent transactions, budget warning card.
- Add transaction: custom keypad, category grid, account picker, note, plus "quick entry"
  (`150 pounds on fuel` / `١٥٠ جنيه بنزين`) that parses amount, currency, category and merchant.
- Budgets: per-category monthly limits with an alert threshold (70 / 80 / 90%) and an in-app warning
  the first time a category crosses it.
- Reports: week / month, total vs last period, donut by category, daily or weekly bars, top places, insight.
- Savings goals with progress rings and contributions.
- Accounts and currencies: multiple accounts, each in its own currency, one converted total, rate table.
- Household: shared monthly budget, member shares, shared expenses.
- Ask your data: local question answering over your own transactions (EN + AR), e.g.
  "how much did I spend on food this month?".
- Auto capture: bank SMS / notification parser for EG, SA, AE and DE message formats.
- Profile photo: pick a picture from the phone, use it as the app avatar, change or remove it later (stored on the device only).
- Receipt scanning: photograph a receipt (or pick a photo) and the app reads the total, the place and the date on the phone, then opens the add form filled in for you to confirm. Nothing is guessed: when the total cannot be read it says so and asks for it.
- Daily picture: today's spending and today's bank withdrawals shown apart, with the running daily average for the month and a short day-by-day strip. A withdrawal is its own transaction kind, so cash out of the bank never inflates your spending.

- Settings: language, country, currency, budget alerts, privacy (data stays on device, JSON export, erase).

Everything is stored on the device (AsyncStorage). No account, no server.

## Structure

```
App.tsx                 app shell, fonts, navigation stack, tab bar
src/theme.ts            design tokens (colors, spacing, type scale, AR/EN font families)
src/i18n/               en.ts, ar.ts, tiny translate helper with {placeholders}
src/store.tsx           app state, persistence, actions, budget alerts
src/lib/                money + FX, dates (Saturday-first week), categories, selectors,
                        receipt text parser (total/place/date), on-device OCR wrapper,
                        natural-language expense parser, bank message parser, ask-your-data engine, avatar picker, seed data
src/components/         ui primitives, charts (react-native-svg), tab bar
src/screens/            onboarding, home, add, budgets, reports, goals, accounts, household, ask, capture, voice, settings
```

## Known limits in this build

- Auto capture from real SMS / notifications needs the full Android build with SMS and
  notification access (not available in Expo Go). The parser and the paste-a-message flow are real;
  wiring it to a notification listener is the next step for an APK.
- Voice input uses the Web Speech API when available (browser / PWA). In Expo Go it falls back to
  typing or the keyboard's own dictation, since speech recognition needs a native module.
- Exchange rates are static reference rates in `src/lib/money.ts`; edit them in code or extend the
  rates sheet to fetch live ones.
- Receipt reading uses Google ML Kit text recognition (`expo-mlkit-ocr`), which is native code: it runs
  in an installed Android build (development build or APK), not in Expo Go and not in the browser. The
  screen says so and lets you type the total instead.
- ML Kit has no Arabic script model. Its recognisers cover Latin, Chinese, Devanagari, Japanese and
  Korean (https://developers.google.com/ml-kit/vision/text-recognition/v2). Receipts printed in Latin
  script, and mixed receipts where the total line is Latin or numeric, read fine; an Arabic-only
  receipt may come back partly unreadable, and then no total is offered. The parser itself understands
  Arabic receipts (Arabic-Indic digits, الإجمالي / المجموع / المطلوب), so it extracts correctly whenever
  the text does come through. An Arabic OCR model would need a second engine.

## Builds

`app.json` is set up for EAS: package id `com.ibrahim.feloos`, version code, icon, splash, the camera
and photo permissions, and the `expo-mlkit-ocr` and `expo-image-picker` config plugins. `eas.json` has
three profiles; the APK one is `preview`.

```
npm install -g eas-cli
eas login                       # the account's own login, never stored in the project
eas build -p android --profile preview   # APK for the phone
```

The APK is what makes receipt reading and the live SMS/notification capture work; Expo Go cannot load
native modules.
