import "dotenv/config";
import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db, events, bookings } from "@repo/database";
import { eq } from "drizzle-orm";
import { app } from "./index";
import http from "http";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
let server: http.Server;
let baseUrl: string;

function startServer(): Promise<void> {
  return new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://localhost:${addr.port}`;
      resolve();
    });
  });
}

async function postBooking(
  eventId: string,
  quantity = 1
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId,
      userEmail: `user_${Math.random().toString(36).slice(2)}@test.com`,
      quantity,
    }),
  });
  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, body };
}

// ---------------------------------------------------------------------------
// Setup / Teardown
// ---------------------------------------------------------------------------
beforeEach(async () => {
  if (!server) await startServer();
  // Clear data before each test
  await db.delete(bookings);
  await db.delete(events);
});

afterAll(async () => {
  server?.close();
});

// ---------------------------------------------------------------------------
// Concurrency Tests
// ---------------------------------------------------------------------------
describe("Concurrent Bookings", () => {
  it("prevents overbooking of the last ticket", async () => {
    // 1. Create an event with exactly 1 ticket remaining
    const [event] = await db
      .insert(events)
      .values({
        name: "Sold-Out Test Event",
        venue: "Test Arena",
        date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        totalTickets: 1,
        bookedTickets: 0,
        basePrice: "100.00",
        currentPrice: "100.00",
        floorPrice: "50.00",
        ceilingPrice: "500.00",
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      })
      .returning();

    // 2. Fire 2 simultaneous booking requests
    const [r1, r2] = await Promise.all([
      postBooking(event.id, 1),
      postBooking(event.id, 1),
    ]);

    const statuses = [r1.status, r2.status].sort();

    // 3. Exactly 1 should succeed (201) and 1 should fail (409)
    expect(statuses).toEqual([201, 409]);

    // 4. DB must show exactly 1 booked ticket — no oversell
    const [updated] = await db
      .select()
      .from(events)
      .where(eq(events.id, event.id));

    expect(updated.bookedTickets).toBe(1);

    // 5. Only one booking row should exist
    const allBookings = await db
      .select()
      .from(bookings)
      .where(eq(bookings.eventId, event.id));

    expect(allBookings).toHaveLength(1);
  });

  it("prevents overbooking when 5 requests race for 2 tickets", async () => {
    const [event] = await db
      .insert(events)
      .values({
        name: "Race Condition Test",
        venue: "Test Venue",
        date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        totalTickets: 2,
        bookedTickets: 0,
        basePrice: "200.00",
        currentPrice: "200.00",
        floorPrice: "100.00",
        ceilingPrice: "1000.00",
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      })
      .returning();

    // 5 simultaneous requests for 1 ticket each
    const results = await Promise.all(
      Array.from({ length: 5 }, () => postBooking(event.id, 1))
    );

    const successes = results.filter((r) => r.status === 201);
    const failures = results.filter((r) => r.status === 409);

    // Exactly 2 succeed, 3 fail
    expect(successes).toHaveLength(2);
    expect(failures).toHaveLength(3);

    // DB shows exactly 2 booked
    const [updated] = await db
      .select()
      .from(events)
      .where(eq(events.id, event.id));

    expect(updated.bookedTickets).toBe(2);
  });

  it("allows booking when tickets are truly available", async () => {
    const [event] = await db
      .insert(events)
      .values({
        name: "Plenty Available",
        venue: "Big Venue",
        date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        totalTickets: 100,
        bookedTickets: 0,
        basePrice: "500.00",
        currentPrice: "500.00",
        floorPrice: "300.00",
        ceilingPrice: "2000.00",
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      })
      .returning();

    const result = await postBooking(event.id, 1);
    expect(result.status).toBe(201);

    const [updated] = await db
      .select()
      .from(events)
      .where(eq(events.id, event.id));

    expect(updated.bookedTickets).toBe(1);
  });

  it("rejects booking for a non-existent event with 404", async () => {
    const result = await postBooking("00000000-0000-0000-0000-000000000000", 1);
    expect(result.status).toBe(404);
  });
});
