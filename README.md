# TicketFlow — Dynamic Event Ticketing Platform

A full-stack event ticketing platform with dynamic pricing. Ticket prices automatically adjust based on time until event, booking velocity, and remaining inventory.

## Prerequisites

- Node.js ≥ 18
- pnpm 9.x (`npm i -g pnpm`)
- PostgreSQL 16 **OR** Docker + Docker Compose

## Setup (under 5 commands)

```bash
# 1. Start the database (Docker)
docker compose up -d

# 2. Install dependencies
pnpm install

# 3. Configure environment
cp packages/database/.env.example packages/database/.env
cp apps/api/.env.example apps/api/.env
# Edit both .env files with your DATABASE_URL if not using Docker defaults

# 4. Push schema and seed
pnpm --filter @repo/database db:push
pnpm --filter @repo/database db:seed

# 5. Run everything
pnpm dev
```

**Docker default DATABASE_URL:** `postgresql://ticketing:ticketing@localhost:5432/ticketing`

The app will be available at:
- Frontend: http://localhost:3000
- API: http://localhost:3001

## Running Tests

```bash
# Unit tests (pricing engine) + coverage report
pnpm --filter api test:coverage

# Concurrency test (requires running DB)
pnpm --filter api test:concurrency

# All tests
pnpm --filter api test
```

## API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/events` | — | List all events with live prices |
| GET | `/events/:id` | — | Event detail + full price breakdown |
| POST | `/events` | x-api-key | Create event |
| POST | `/bookings` | — | Book tickets |
| GET | `/bookings?eventId=:id` | — | List bookings for an event |
| GET | `/analytics/events/:id` | — | Per-event metrics |
| GET | `/analytics/summary` | — | System-wide metrics |
| POST | `/seed` | x-api-key | Re-seed the database |
| GET | `/health` | — | Health check |

## Environment Variables

### `packages/database/.env`
| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |

### `apps/api/.env`
| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | — | PostgreSQL connection string |
| `PORT` | `3001` | API server port |
| `ADMIN_API_KEY` | — | API key for admin endpoints |
| `PRICING_TIME_WEIGHT` | `1.0` | Global multiplier for time rule |
| `PRICING_DEMAND_WEIGHT` | `1.0` | Global multiplier for demand rule |
| `PRICING_INVENTORY_WEIGHT` | `1.0` | Global multiplier for inventory rule |

### `apps/web/.env.local`
| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | API base URL |

## Tech Stack

- **Monorepo**: Turborepo
- **Frontend**: Next.js 15 App Router, React 19, Tailwind v4
- **Backend**: Express 4 + TypeScript
- **Database**: PostgreSQL 16 + Drizzle ORM
- **Testing**: Vitest + @vitest/coverage-v8
- **Infrastructure**: Docker Compose

## Architecture

See [DESIGN.md](./DESIGN.md) for a detailed explanation of the pricing algorithm, concurrency solution, and architectural decisions.
