// ---------------------------------------------------------------------------
// Pricing Engine — pure functions, zero DB coupling
// ---------------------------------------------------------------------------

export interface PricingRulesConfig {
  timeWeight: number;
  demandWeight: number;
  inventoryWeight: number;
}

export interface PricingContext {
  basePrice: number;
  floorPrice: number;
  ceilingPrice: number;
  /** When the event takes place */
  eventDate: Date;
  totalTickets: number;
  bookedTickets: number;
  /** Number of bookings placed in the last 60 minutes */
  recentBookings: number;
  pricingRules: PricingRulesConfig;
}

export interface PriceBreakdown {
  basePrice: number;
  timeAdjustment: number;
  demandAdjustment: number;
  inventoryAdjustment: number;
  /** basePrice × (1 + weighted sum), before clamping */
  rawPrice: number;
  /** Final price after floor/ceiling clamp */
  currentPrice: number;
  floorPrice: number;
  ceilingPrice: number;
  /** Did the ceiling kick in? */
  clamped: boolean;
}

// ---------------------------------------------------------------------------
// Rule 1: Time-based
// ---------------------------------------------------------------------------
/**
 * Returns a decimal adjustment based on how soon the event is.
 *   ≤ 1 day  → +0.50
 *   ≤ 7 days → +0.20
 *   else     → +0.00
 */
export function timeRule(ctx: PricingContext): number {
  const msUntilEvent = ctx.eventDate.getTime() - Date.now();
  const daysUntilEvent = msUntilEvent / (1000 * 60 * 60 * 24);

  if (daysUntilEvent <= 1) return 0.5;
  if (daysUntilEvent <= 7) return 0.2;
  return 0;
}

// ---------------------------------------------------------------------------
// Rule 2: Demand-based
// ---------------------------------------------------------------------------
/**
 * Returns a decimal adjustment based on recent booking velocity.
 *   > 10 bookings in last hour → +0.15
 *   else                       → +0.00
 */
export function demandRule(ctx: PricingContext): number {
  return ctx.recentBookings > 10 ? 0.15 : 0;
}

// ---------------------------------------------------------------------------
// Rule 3: Inventory-based
// ---------------------------------------------------------------------------
/**
 * Returns a decimal adjustment based on remaining inventory.
 *   < 20% remaining → +0.25
 *   else            → +0.00
 */
export function inventoryRule(ctx: PricingContext): number {
  if (ctx.totalTickets === 0) return 0;
  const remaining = ctx.totalTickets - ctx.bookedTickets;
  const pctRemaining = remaining / ctx.totalTickets;
  return pctRemaining < 0.2 ? 0.25 : 0;
}

// ---------------------------------------------------------------------------
// Combinator
// ---------------------------------------------------------------------------
/**
 * Calculates the final ticket price using the formula from the spec:
 *   currentPrice = basePrice × (1 + Σ(weight_i × adjustment_i))
 * Clamped to [floorPrice, ceilingPrice].
 */
export function calculatePrice(ctx: PricingContext): PriceBreakdown {
  const { basePrice, floorPrice, ceilingPrice, pricingRules } = ctx;

  // Read global env weight overrides, falling back to per-event weights
  const timeWeight =
    parseFloat(process.env.PRICING_TIME_WEIGHT ?? "") ||
    pricingRules.timeWeight;
  const demandWeight =
    parseFloat(process.env.PRICING_DEMAND_WEIGHT ?? "") ||
    pricingRules.demandWeight;
  const inventoryWeight =
    parseFloat(process.env.PRICING_INVENTORY_WEIGHT ?? "") ||
    pricingRules.inventoryWeight;

  const timeAdj = timeRule(ctx);
  const demandAdj = demandRule(ctx);
  const inventoryAdj = inventoryRule(ctx);

  const totalMultiplier =
    1 +
    timeWeight * timeAdj +
    demandWeight * demandAdj +
    inventoryWeight * inventoryAdj;

  const rawPrice = parseFloat((basePrice * totalMultiplier).toFixed(2));
  const currentPrice = Math.min(Math.max(rawPrice, floorPrice), ceilingPrice);
  const clamped = rawPrice < floorPrice || rawPrice > ceilingPrice;

  return {
    basePrice,
    timeAdjustment: timeAdj,
    demandAdjustment: demandAdj,
    inventoryAdjustment: inventoryAdj,
    rawPrice,
    currentPrice: parseFloat(currentPrice.toFixed(2)),
    floorPrice,
    ceilingPrice,
    clamped,
  };
}
