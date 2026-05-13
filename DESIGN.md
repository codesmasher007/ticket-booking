# Design Notes

## Pricing Algorithm

Formula is `currentPrice = basePrice × (1 + Σ(weight_i × adjustment_i))`. Multiplier felt cleaner than flat adds.

Three rules: time-based (+20% within 7 days, +50% within 1 day), demand-based (+15% if >10 bookings last hour), inventory-based (+25% if <20% tickets left). Each rule has a weight, default 1.0, overridable via env vars or per event JSON column. Setting a weight to 0 disables that rule for a specific event.

Rules are pure functions, no DB calls inside them, easy to test. Price clamps to floor/ceiling at the end.

## Concurrency Control

Two users hit the last ticket at the same time, both see "1 available", both book, you oversell. Classic problem.

Used `SELECT FOR UPDATE` in a Postgres transaction. First request grabs the row lock, second waits. When first commits, second re-reads, sees 0 left, gets a 409. Looked at optimistic locking but didn't want retry logic on the client side. Trade-off is bookings for same event serialize but that's acceptable here.

## Monorepo

npm workspaces. Three packages: `@repo/database`, `@repo/ui`, `@repo/eslint-config`. Both apps reference database via file path so no publish step needed.

Dropped Turborepo, plain npm scripts instead. Two apps don't need a task graph.

## Trade-offs

Demand rule counts bookings via DB query on every pricing call, would need Redis at scale. `bookedTickets` is a denormalized counter, fast to read but updated inside the booking transaction to stay in sync. Auth is a hardcoded API key, fine for this scope.

## What I'd Improve

Cache prices with short TTL, WebSocket instead of polling, real auth, read replica for analytics, rate limiting on bookings.
