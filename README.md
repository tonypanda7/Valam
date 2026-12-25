# Valam · Ledger

React Native + Expo, NestJS on Fastify, PostgreSQL and Drizzle. Run with Node 24+ and npm:

```sh
npm run setup
npm run dev
```

Open http://localhost:8082. Create a test account and select any time in the daily review clock. Hours and minutes accept typing or arrow controls. The API stores local wall time as `HH:mm`; skipping saves no reminder. On Android and iOS, grant notification permission to receive local reminders. The browser saves the preference only.

Development runs a dedicated PostgreSQL instance on port 55440 with data under `apps/api/.local/`, the API at `127.0.0.1:3200`, and Metro at `localhost:8082`. Use Ctrl+C to stop. Mobile builds use `EXPO_PUBLIC_API_URL` for the API origin; use a reachable HTTPS origin on physical devices.

First build: account access, onboarding, manual cash entries, CSV import preview, statement-reference deduplication, monthly spending, recent activity, simple search and a monthly budget. Try `examples/bank.csv` with account suffix `4821`. Ask supports local search and preset monthly totals, not voice or general AI queries yet. SMS, PDFs, reconciliation across sources, linked payments, bills, goals and forecasts are future work.

`npm run check` builds the API and checks mobile types. After changes to `apps/api/src/schema.ts`, run `npm run migrate:generate --prefix apps/api` and review the generated SQL. Migrations apply when the API starts.
