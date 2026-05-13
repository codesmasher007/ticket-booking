import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  timeRule,
  demandRule,
  inventoryRule,
  calculatePrice,
  PricingContext,
} from "./engine";

function makeCtx(overrides: Partial<PricingContext> = {}): PricingContext {
  return {
    basePrice: 100,
    floorPrice: 50,
    ceilingPrice: 200,
    eventDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    totalTickets: 100,
    bookedTickets: 50,
    recentBookings: 0,
    pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
    ...overrides,
  };
}

describe("timeRule", () => {
  it("returns 0 when event is more than 7 days away", () => {
    const ctx = makeCtx({ eventDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) });
    expect(timeRule(ctx)).toBe(0);
  });

  it("returns 0.2 when event is within 7 days but more than 1 day", () => {
    const ctx = makeCtx({ eventDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) });
    expect(timeRule(ctx)).toBe(0.2);
  });

  it("returns 0.5 when event is within 1 day", () => {
    const ctx = makeCtx({ eventDate: new Date(Date.now() + 12 * 60 * 60 * 1000) });
    expect(timeRule(ctx)).toBe(0.5);
  });

  it("returns 0.5 when event is exactly at 1 day boundary", () => {
    const ctx = makeCtx({ eventDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000 - 1000) });
    expect(timeRule(ctx)).toBe(0.5);
  });

  it("returns 0.2 when event is exactly at 7 day boundary", () => {
    const ctx = makeCtx({ eventDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 - 1000) });
    expect(timeRule(ctx)).toBe(0.2);
  });
});

describe("demandRule", () => {
  it("returns 0 when recentBookings is exactly 10", () => {
    const ctx = makeCtx({ recentBookings: 10 });
    expect(demandRule(ctx)).toBe(0);
  });

  it("returns 0 when recentBookings is below 10", () => {
    const ctx = makeCtx({ recentBookings: 5 });
    expect(demandRule(ctx)).toBe(0);
  });

  it("returns 0 when recentBookings is 0", () => {
    const ctx = makeCtx({ recentBookings: 0 });
    expect(demandRule(ctx)).toBe(0);
  });

  it("returns 0.15 when recentBookings is 11", () => {
    const ctx = makeCtx({ recentBookings: 11 });
    expect(demandRule(ctx)).toBe(0.15);
  });

  it("returns 0.15 when recentBookings is well above 10", () => {
    const ctx = makeCtx({ recentBookings: 50 });
    expect(demandRule(ctx)).toBe(0.15);
  });
});

describe("inventoryRule", () => {
  it("returns 0 when totalTickets is 0", () => {
    const ctx = makeCtx({ totalTickets: 0, bookedTickets: 0 });
    expect(inventoryRule(ctx)).toBe(0);
  });

  it("returns 0 when 50% of tickets remain", () => {
    const ctx = makeCtx({ totalTickets: 100, bookedTickets: 50 });
    expect(inventoryRule(ctx)).toBe(0);
  });

  it("returns 0 when exactly 20% remain", () => {
    const ctx = makeCtx({ totalTickets: 100, bookedTickets: 80 });
    expect(inventoryRule(ctx)).toBe(0);
  });

  it("returns 0.25 when less than 20% remain", () => {
    const ctx = makeCtx({ totalTickets: 100, bookedTickets: 85 });
    expect(inventoryRule(ctx)).toBe(0.25);
  });

  it("returns 0.25 when only 1 ticket remains out of 100", () => {
    const ctx = makeCtx({ totalTickets: 100, bookedTickets: 99 });
    expect(inventoryRule(ctx)).toBe(0.25);
  });
});

describe("calculatePrice", () => {
  describe("no adjustments", () => {
    it("returns basePrice when no rules trigger", () => {
      const ctx = makeCtx({
        eventDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 50,
      });
      const result = calculatePrice(ctx);
      expect(result.basePrice).toBe(100);
      expect(result.rawPrice).toBe(100);
      expect(result.currentPrice).toBe(100);
      expect(result.clamped).toBe(false);
    });
  });

  describe("floor constraint", () => {
    it("clamps to floor when rawPrice below floor", () => {
      const ctx = makeCtx({
        basePrice: 40,
        floorPrice: 50,
        ceilingPrice: 200,
        eventDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 50,
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      expect(result.currentPrice).toBe(50);
      expect(result.clamped).toBe(true);
    });
  });

  describe("ceiling constraint", () => {
    it("clamps to ceiling when rawPrice above ceiling", () => {
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 110,
        eventDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
        recentBookings: 20,
        totalTickets: 100,
        bookedTickets: 90,
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      expect(result.currentPrice).toBe(110);
      expect(result.clamped).toBe(true);
    });
  });

  describe("no clamping within bounds", () => {
    it("sets clamped=false when rawPrice is within floor and ceiling", () => {
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 300,
        eventDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 50,
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      expect(result.rawPrice).toBe(result.currentPrice);
      expect(result.clamped).toBe(false);
    });
  });

  describe("combined adjustments", () => {
    it("applies all three rules when all trigger", () => {
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 500,
        eventDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
        recentBookings: 20,
        totalTickets: 100,
        bookedTickets: 90,
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      expect(result.timeAdjustment).toBe(0.5);
      expect(result.demandAdjustment).toBe(0.15);
      expect(result.inventoryAdjustment).toBe(0.25);
      const expected = parseFloat((100 * (1 + 0.5 + 0.15 + 0.25)).toFixed(2));
      expect(result.rawPrice).toBe(expected);
      expect(result.clamped).toBe(false);
    });

    it("returns correct breakdown fields", () => {
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 200,
        eventDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 50,
      });
      const result = calculatePrice(ctx);
      expect(result).toMatchObject({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 200,
      });
    });
  });

  describe("env var weight overrides", () => {
    beforeEach(() => {
      delete process.env.PRICING_TIME_WEIGHT;
      delete process.env.PRICING_DEMAND_WEIGHT;
      delete process.env.PRICING_INVENTORY_WEIGHT;
    });

    afterEach(() => {
      delete process.env.PRICING_TIME_WEIGHT;
      delete process.env.PRICING_DEMAND_WEIGHT;
      delete process.env.PRICING_INVENTORY_WEIGHT;
    });

    it("uses PRICING_TIME_WEIGHT env var when set", () => {
      process.env.PRICING_TIME_WEIGHT = "2";
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 500,
        eventDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 50,
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      const expected = parseFloat((100 * (1 + 2 * 0.5)).toFixed(2));
      expect(result.rawPrice).toBe(expected);
    });

    it("uses PRICING_DEMAND_WEIGHT env var when set", () => {
      process.env.PRICING_DEMAND_WEIGHT = "3";
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 1000,
        eventDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        recentBookings: 20,
        totalTickets: 100,
        bookedTickets: 50,
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      const expected = parseFloat((100 * (1 + 3 * 0.15)).toFixed(2));
      expect(result.rawPrice).toBe(expected);
    });

    it("uses PRICING_INVENTORY_WEIGHT env var when set", () => {
      process.env.PRICING_INVENTORY_WEIGHT = "4";
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 1000,
        eventDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 90,
        pricingRules: { timeWeight: 1, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      const expected = parseFloat((100 * (1 + 4 * 0.25)).toFixed(2));
      expect(result.rawPrice).toBe(expected);
    });

    it("falls back to pricingRules weights when env vars not set", () => {
      const ctx = makeCtx({
        basePrice: 100,
        floorPrice: 50,
        ceilingPrice: 500,
        eventDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
        recentBookings: 0,
        totalTickets: 100,
        bookedTickets: 50,
        pricingRules: { timeWeight: 0.5, demandWeight: 1, inventoryWeight: 1 },
      });
      const result = calculatePrice(ctx);
      const expected = parseFloat((100 * (1 + 0.5 * 0.5)).toFixed(2));
      expect(result.rawPrice).toBe(expected);
    });
  });
});
