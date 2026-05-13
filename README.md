# Ticketing Platform

Event ticketing with dynamic pricing based on time, demand, and inventory.

## Setup

```bash
npm install
cd packages/database && npx drizzle-kit push && npx tsx src/seed.ts
cd ../.. && npm run dev
```

API on `localhost:3001`, web on `localhost:3000`.

## Env

`packages/database/.env` and `apps/api/.env` — set `DATABASE_URL`.
`apps/web/.env.local` — set `NEXT_PUBLIC_API_URL=http://localhost:3001`.

Pricing weights (`PRICING_TIME_WEIGHT`, `PRICING_DEMAND_WEIGHT`, `PRICING_INVENTORY_WEIGHT`) default to 1.0.

## Tests

```bash
cd apps/api
npx vitest run                              # unit tests, no DB needed
npx vitest run src/concurrency.test.ts     # needs live DB
```
