# Valam · Ledger

React Native + Expo, NestJS on Fastify, PostgreSQL and Drizzle. Run with Node 24+ and npm:

```sh
npm run setup
npm run dev
```

Open http://localhost:8082. Create a test account and select any time in the daily review clock. Hours and minutes accept typing or arrow controls. The API stores local wall time as `HH:mm`; skipping saves no reminder. On Android and iOS, grant notification permission to receive local reminders. The browser saves the preference only.

Development runs a dedicated PostgreSQL instance on port 55440 with data under `apps/api/.local/`, the API at `127.0.0.1:3200`, and Metro at `localhost:8082`. Use Ctrl+C to stop. Mobile builds use `EXPO_PUBLIC_API_URL` for the API origin; use a reachable HTTPS origin on physical devices.

## Demo

1. Import → SMS. Use account `4821` and paste `examples/alerts.txt`. Preview and confirm.
2. Import `examples/reconciliation.csv` with the same suffix. One payment matches, one is recovered. Importing again adds zero. Open **Import history & coverage** for balance checks, account names and source deletion.
3. Open **Campus Cafe**, select **Friend**, confirm reimbursement. ₹2,400 paid − ₹1,800 returned = ₹600 personal spending. Linking attributes the offset to the original expense date. An incoming payment can only offset one expense; own transfers must match in full.
4. Ask “all time spending” or “எல்லா செலவுகள்”. The fixtures are dated December 2026. Local English, Tamil and Hindi search supports common spending/income phrases, known merchants, categories and simple periods. Check the applied filters and supporting rows.
5. **Plan** tracks budgets, bills and goal contributions. Marking a bill paid or contributing to a goal does not create a transaction. Forecast uses an editable opening balance, trailing 30-day net spending excluding Bills, outstanding bills, and a hypothetical purchase. The ±20% range is a scenario, not a confidence interval.

## Android USB test build

Use JDK 17 and Android SDK 36 with platform-tools, NDK 27.1.12297006 and CMake 3.22.1. Set `JAVA_HOME` and `ANDROID_HOME` if needed. From the repo root:

```sh
npm run apk:usb
# Keep npm run dev running in a separate terminal.
npm run install:usb
```

This builds a debug-key-signed test APK with a bundled JS app for arm64 phones. Set `VALAM_ABI=arm64-v8a,x86_64` to include an emulator. The app uses `adb reverse` to reach the computer’s API on port 3200. USB debugging must be authorized. After reconnecting, restore the tunnel with `adb reverse tcp:3200 tcp:3200`. Set `ANDROID_SERIAL` if multiple devices are attached.

To check inbox sync, open Import → SMS, enter a supported account suffix and tap **Read recent bank alerts**. Check the permission prompt, review the filtered text, then preview and confirm. Repeat the import and verify zero new entries. Use a test account; only confirm records you want stored on the local server.

## Import contracts

Use distinct last-four account identifiers. Each file must contain 1–500 chronological entries with unique references. See `examples/bank.csv` for headers. Text PDFs need one row per line with the same six columns and `-` for an empty debit or credit. Running balances validate transitions after the first row.

For inbox access rebuild the Android development app (`npm run android --prefix apps/mobile` with an Android SDK). The local filter applies the user’s FinFlow sender and content rules to up to 2,000 recent messages containing the account suffix over 90 days. It recognizes Axis, Canara, Indian Bank, HDFC, ICICI, SBI, Kotak and Paytm DLT IDs. Only completed payments with a matching account, amount, direction and reference reach review (up to 500). Missing full dates use the inbox receipt date in India.

Expo Go, iOS and browser support pasted alerts, one per line with a full date. Prefix a line with `[AD-HDFCBK-S]` or another sender ID in brackets to check the sender too. Without that prefix only message content can be checked. Review before sending to the API.

## Optional integrations

Copy `apps/api/.env.example` to `apps/api/.env`, fill server-only values and restart dev. Leave `IMPORT_KEY` unset in local dev to use the generated `.local/import-key`. Back it up with the database. Normalized import snapshots are AES-256-GCM encrypted; searchable ledger columns are ordinary PostgreSQL data. Use encrypted volumes and backups for deployment. Use synthetic records for testing.

Set `SARVAM_API_KEY` and enable individual services in **Profile**: Sarvam 105B for question filters, Saaras v4 and Bulbul v4 Flash for speech, Document AI Extract for selected redacted PDFs via **Vision**. Voice input populates a draft for review. With services off, text PDFs and CSV are parsed by the Valam server. Email recovery requires `SMTP_URL` and `MAIL_FROM`. No live bank connection.

With dev running, `npm test` creates and deletes isolated synthetic users. It checks concurrent reimports, ambiguous matches, authorization, reimbursements, three-language queries, planning, forecasts and source deletion.

`npm run check` builds the API and checks mobile types. After changes to `apps/api/src/schema.ts`, run `npm run migrate:generate --prefix apps/api` and review the generated SQL. Migrations apply when the API starts.
