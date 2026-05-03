import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  timeRule,
  demandRule,
  inventoryRule,
  calculatePrice,
  type PricingContext,
} from "./engine";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function daysFromNow(days: number): Date {
  const d = new Date();
  d.setTime(d.getTime() + days * 24 * 60 * 60 * 1000);
  return d;
}

function baseCtx(overrides: Partial<PricingContext> = {}): PricingContext {
  return {
    basePrice: 1000,
    floorPrice: 500,
    ceilingPrice: 3000,
    eventDate: daysFromNow(30),
    totalTickets: 100,
    bookedTickets: 0,
    recentBookings: 0,
    pricingRules: { timeWeight: 1.0, demandWeight: 1.0, inventoryWeight: 1.0 },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Time Rule
// ---------------------------------------------------------------------------
describe("timeRule", () => {
  it("returns 0 for events 30+ days away", () => {
    expect(timeRule(baseCtx({ eventDate: daysFromNow(30) }))).toBe(0);
  });

  it("returns 0 for events exactly 8 days away", () => {
    expect(timeRule(baseCtx({ eventDate: daysFromNow(8) }))).toBe(0);
  });

  it("returns 0.20 for events within 7 days", () => {
    expect(timeRule(baseCtx({ eventDate: daysFromNow(6) }))).toBe(0.2);
  });

  it("returns 0.20 for events exactly 7 days away", () => {
    expect(timeRule(baseCtx({ eventDate: daysFromNow(7) }))).toBe(0.2);
  });

  it("returns 0.50 for events tomorrow (≤1 day)", () => {
    expect(timeRule(baseCtx({ eventDate: daysFromNow(0.5) }))).toBe(0.5);
  });

  it("returns 0.50 for events exactly 1 day away", () => {
    expect(timeRule(baseCtx({ eventDate: daysFromNow(1) }))).toBe(0.5);
  });
});

// ---------------------------------------------------------------------------
// Demand Rule
// ---------------------------------------------------------------------------
describe("demandRule", () => {
  it("returns 0 when recent bookings ≤ 10", () => {
    expect(demandRule(baseCtx({ recentBookings: 10 }))).toBe(0);
  });

  it("returns 0 when no recent bookings", () => {
    expect(demandRule(baseCtx({ recentBookings: 0 }))).toBe(0);
  });

  it("returns 0.15 when recent bookings > 10", () => {
    expect(demandRule(baseCtx({ recentBookings: 11 }))).toBe(0.15);
  });

  it("returns 0.15 for very high booking velocity", () => {
    expect(demandRule(baseCtx({ recentBookings: 100 }))).toBe(0.15);
  });
});

// ---------------------------------------------------------------------------
// Inventory Rule
// ---------------------------------------------------------------------------
describe("inventoryRule", () => {
  it("returns 0 when 50% tickets remain", () => {
    expect(
      inventoryRule(baseCtx({ totalTickets: 100, bookedTickets: 50 }))
    ).toBe(0);
  });

  it("returns 0 when exactly 20% remain", () => {
    expect(
      inventoryRule(baseCtx({ totalTickets: 100, bookedTickets: 80 }))
    ).toBe(0);
  });

  it("returns 0.25 when less than 20% remain", () => {
    expect(
      inventoryRule(baseCtx({ totalTickets: 100, bookedTickets: 85 }))
    ).toBe(0.25);
  });

  it("returns 0.25 when only 1 ticket remains", () => {
    expect(
      inventoryRule(baseCtx({ totalTickets: 100, bookedTickets: 99 }))
    ).toBe(0.25);
  });

  it("returns 0 when totalTickets is 0 (guard)", () => {
    expect(inventoryRule(baseCtx({ totalTickets: 0, bookedTickets: 0 }))).toBe(
      0
    );
  });
});

// ---------------------------------------------------------------------------
// calculatePrice — combined rules
// ---------------------------------------------------------------------------
describe("calculatePrice", () => {
  it("returns basePrice when no rules trigger", () => {
    const result = calculatePrice(
      baseCtx({
        eventDate: daysFromNow(30),
        bookedTickets: 0,
        recentBookings: 0,
      })
    );
    expect(result.currentPrice).toBe(1000);
    expect(result.clamped).toBe(false);
  });

  it("applies time adjustment correctly", () => {
    const result = calculatePrice(
      baseCtx({ eventDate: daysFromNow(6), bookedTickets: 0, recentBookings: 0 })
    );
    // 1000 * (1 + 1.0*0.20) = 1200
    expect(result.currentPrice).toBe(1200);
    expect(result.timeAdjustment).toBe(0.2);
  });

  it("applies demand adjustment correctly", () => {
    const result = calculatePrice(
      baseCtx({ eventDate: daysFromNow(30), recentBookings: 15, bookedTickets: 0 })
    );
    // 1000 * (1 + 1.0*0.15) = 1150
    expect(result.currentPrice).toBe(1150);
    expect(result.demandAdjustment).toBe(0.15);
  });

  it("applies inventory adjustment correctly", () => {
    const result = calculatePrice(
      baseCtx({
        eventDate: daysFromNow(30),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 85,
      })
    );
    // 1000 * (1 + 1.0*0.25) = 1250
    expect(result.currentPrice).toBe(1250);
    expect(result.inventoryAdjustment).toBe(0.25);
  });

  it("combines all three rules", () => {
    const result = calculatePrice(
      baseCtx({
        eventDate: daysFromNow(0.5), // +0.50
        recentBookings: 20,           // +0.15
        totalTickets: 100,
        bookedTickets: 90,            // +0.25
      })
    );
    // 1000 * (1 + 0.5 + 0.15 + 0.25) = 1000 * 1.9 = 1900
    expect(result.currentPrice).toBe(1900);
    expect(result.rawPrice).toBe(1900);
    expect(result.clamped).toBe(false);
  });

  it("clamps to ceiling price", () => {
    const result = calculatePrice(
      baseCtx({
        ceilingPrice: 1100,
        eventDate: daysFromNow(0.5), // +0.50
        recentBookings: 20,           // +0.15
        totalTickets: 100,
        bookedTickets: 90,            // +0.25
        // raw = 1900, ceiling = 1100
      })
    );
    expect(result.currentPrice).toBe(1100);
    expect(result.clamped).toBe(true);
  });

  it("clamps to floor price", () => {
    const result = calculatePrice(
      baseCtx({
        basePrice: 200,
        floorPrice: 500, // floor > raw
        eventDate: daysFromNow(30),
        recentBookings: 0,
        bookedTickets: 0,
        // raw = 200, floor = 500
      })
    );
    expect(result.currentPrice).toBe(500);
    expect(result.clamped).toBe(true);
  });

  it("is deterministic — same input always yields same output", () => {
    const ctx = baseCtx({
      eventDate: daysFromNow(5),
      recentBookings: 12,
      totalTickets: 100,
      bookedTickets: 85,
    });
    const r1 = calculatePrice(ctx);
    const r2 = calculatePrice(ctx);
    expect(r1.currentPrice).toBe(r2.currentPrice);
  });

  it("respects per-event pricing weights", () => {
    const result = calculatePrice(
      baseCtx({
        eventDate: daysFromNow(6), // timeAdj = 0.20
        recentBookings: 0,
        bookedTickets: 0,
        pricingRules: { timeWeight: 2.0, demandWeight: 1.0, inventoryWeight: 1.0 },
      })
    );
    // 1000 * (1 + 2.0*0.20) = 1400
    expect(result.currentPrice).toBe(1400);
  });
});
