# Ledger (Expo + React Native)

Expense, income and savings tracker with a **Planned vs Actual** model per month.
Layouts follow the "Ledger: React Native App Design" canvas.

## Run

```bash
npm install
npx expo start        # press i / a, or scan with Expo Go
npm run typecheck
```

Prototype sign-in: enter any email, then any 6 digits.

## Stack

Expo SDK 58 · TypeScript · Expo Router (file-based, built on React Navigation) · zustand + AsyncStorage ·
react-native-svg (charts) · react-native-gesture-handler (swipe rows) · Plus Jakarta Sans.

## Architecture

```
src/
├─ app/                       Routes only. Every file is a screen.
│  ├─ _layout.tsx             Fonts, providers, auth gate (Stack.Protected)
│  ├─ (auth)/login.tsx        Email + 6-digit code
│  ├─ (tabs)/                 Floating custom TabBar
│  │  ├─ index.tsx            Home: balance hero, plan vs actual cards, recent
│  │  ├─ activity.tsx         Actual | Planned, search, filters, swipe edit/delete
│  │  ├─ plan.tsx             Monthly plan, copy from last month
│  │  └─ insights.tsx         Donut, income vs expenses, savings rate, alerts
│  ├─ add.tsx                 Add / edit sheet (transparentModal). ?id= to edit
│  ├─ sms-capture.tsx         Android bank-message permission and review inbox
│  ├─ breakdown/[type].tsx    Category breakdown sheet (expense | income | saving)
│  ├─ goals.tsx               Goal rings
│  └─ settings.tsx            Preferences, CSV export, sign out
├─ components/
│  ├─ ui/                     Button, Chip, Segmented, Toggle, Card, ProgressBar,
│  │                          Money, AppText, Sheet, ScreenHeader, MonthPill
│  ├─ charts/                 Sparkline, Donut, BarChart, ProgressRing (SVG)
│  └─ TabBar, EntryRow, PlanActualCard, Screen
├─ store/                     zustand: entries, goals, settings, auth, ui (month)
├─ lib/                       money (paise + INR grouping), dates, selectors, csv, categories
├─ data/seed.ts               Sample data (Oct 2026)
├─ theme/index.ts             Colours, radii, spacing, type scale (single source)
└─ types.ts                   Entry, Goal, User
```

### Rules the code follows

- **Money is integer paise.** Convert at the edges (`toPaise`, `formatINR`). Balance = actual income − expenses − savings, across all months.
- **Entries are one table.** `kind: 'actual' | 'planned'`; actual rows have `date`, planned rows only `month`.
- **Screens read selectors, not raw arrays** (`lib/selectors.ts`), so swapping AsyncStorage for SQLite only touches `store/`.
- **All amounts render through `<Money>`**, so "Hide amounts" works everywhere.
- **Touch targets are 44 or larger. Over-budget shows an icon and words, not colour alone.**

## Android home-screen widgets and SMS capture

The Android home screen offers four Ledger widgets: balance and plan (4×2), today's spending (2×2), next EMI due (2×2), and quick add (4×1). Tapping a widget opens Add; the quick-add widget also offers expense and income links. Widgets refresh when ledger entries, loans, or app-lock settings change. When app lock is enabled, widget amounts are masked while the device or app is locked.

SMS / UPI capture is Android-only. Ledger asks for permission only after showing an explanation, scans only the configured bank/UPI sender IDs, parses message text on-device, and stores/syncs only parsed details and a hash of the message ID. Suggestions remain reviewable in Settings; Add/Edit creates an entry, and Ignore leaves the ledger unchanged. Google Play restricts SMS permissions, so Play distribution approval is not guaranteed.

Both features require a Ledger Android development build; they are not available in Expo Go. Build one with `npx eas-cli@latest build --platform android --profile development` or `npx eas-cli@latest build --platform android --profile preview` for the internal APK. The generated `android/` project is managed by Expo prebuild; do not edit it by hand.

## Not built yet

- Backend for the email code (`store/auth.ts` is a local stub).
- Notifications for budget alerts and bill reminders (`expo-notifications`).
- Import from CSV, light/dark theme.
- Insights amounts in the donut centre ignore "Hide amounts".
