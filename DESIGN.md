# DESIGN.md

## Pricing Algorithm

The dynamic pricing engine lives in `apps/api/src/pricing/engine.ts` as a set of pure functions with zero database coupling. This was a deliberate architectural choice: pure functions are trivially unit-testable, deterministic, and easy to reason about.

Three independent rules each return a decimal multiplier adjustment:

**Time-based rule** — Price pressure increases as the event date approaches. Events 30+ days away carry no surcharge. Within 7 days the price rises 20%, and within 24 hours it rises 50%. The thresholds mirror real-world last-minute demand patterns.

**Demand-based rule** — If more than 10 bookings were placed in the last 60 minutes, a 15% surcharge applies. This captures booking velocity rather than raw volume, so a popular but slow-selling event isn't unfairly penalised.

**Inventory-based rule** — When fewer than 20% of tickets remain, a 25% surcharge kicks in. This models scarcity pricing naturally without needing a separate "surge" system.

The three adjustments are combined using the formula from the spec:

```
currentPrice = basePrice × (1 + Σ(weight_i × adjustment_i))
```

Each weight is configurable via environment variable (`PRICING_TIME_WEIGHT`, etc.) and can also be overridden per-event via the `pricingRules` JSON column, giving operators fine-grained control. The result is clamped to `[floorPrice, ceilingPrice]` to prevent extreme spikes.

## Concurrency Solution

The critical requirement was preventing two simultaneous booking requests from overselling the last ticket. The solution uses PostgreSQL's **row-level locking** via `SELECT ... FOR UPDATE` inside a transaction.

The booking flow is:
1. Begin transaction
2. `SELECT * FROM events WHERE id = $1 FOR UPDATE` — acquires an exclusive row lock
3. Check `bookedTickets + quantity ≤ totalTickets` with the freshly-locked values
4. Recalculate price
5. Insert booking row
6. Update `bookedTickets` and `currentPrice` on the event
7. Commit

When two requests race to the last ticket, the second one blocks at step 2 until the first transaction commits. It then reads the updated `bookedTickets`, fails the availability check at step 3, and returns a 409. This is proven by the automated concurrency test in `apps/api/src/concurrency.test.ts`, which fires concurrent requests via `Promise.all` and asserts exactly one 201 and one 409.

Row-level locking was chosen over application-level locking (e.g. Redis) because it requires no additional infrastructure, is ACID-safe by default, and cannot leak if the process crashes mid-booking.

## Monorepo Architecture

The Turborepo structure keeps concerns cleanly separated:

- `packages/database` — single source of truth for schema, migrations, and the DB client. Both the API and any future services import from here via workspace alias (`@repo/database`), ensuring no schema drift.
- `apps/api` — Express REST API. Chosen over NestJS for its lower ceremony and faster iteration cycle given the assignment timeline.
- `apps/web` — Next.js 15 App Router frontend. Uses Server Components for data fetching (no client-side waterfalls) and a single Client Component island (`BookingForm`) for interactivity and price polling.

## Trade-offs

- **No Redis caching**: Recent booking counts are computed by querying the bookings table with a timestamp filter. For production this would be a Redis counter with a 60-minute TTL; for the assignment it keeps the infrastructure minimal.
- **Email-based user identity**: No auth system. The trade-off is that anyone who knows your email can see your bookings — acceptable for a demo, unacceptable in production.
- **No background price recalculation**: Prices are recalculated on every read request. For high-traffic events a background worker would pre-compute and cache prices. The polling approach on the frontend (30s) covers the demo case.

## What I Would Improve With More Time

1. **Redis price caching** with a short TTL to eliminate redundant pricing calculations on every `/events` request.
2. **WebSocket push** for real-time price updates instead of polling, so all open browser tabs reflect a sold-out event instantly.
3. **Proper auth** (NextAuth or Clerk) to tie bookings to verified user accounts.
4. **Booking cancellation** with automatic price recalculation when tickets are released back to the pool.
5. **Rate limiting** on the booking endpoint to prevent bot-driven demand manipulation.
