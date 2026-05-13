export interface PricingRulesConfig {
  timeWeight: number;
  demandWeight: number;
  inventoryWeight: number;
}

export interface PricingContext {
  basePrice: number;
  floorPrice: number;
  ceilingPrice: number;
  eventDate: Date;
  totalTickets: number;
  bookedTickets: number;
  recentBookings: number;
  pricingRules: PricingRulesConfig;
}

export interface PriceBreakdown {
  basePrice: number;
  timeAdjustment: number;
  demandAdjustment: number;
  inventoryAdjustment: number;
  rawPrice: number;
  currentPrice: number;
  floorPrice: number;
  ceilingPrice: number;
  clamped: boolean;
}
export function timeRule(ctx: PricingContext): number {
  const msUntilEvent = ctx.eventDate.getTime() - Date.now();
  const daysUntilEvent = msUntilEvent / (1000 * 60 * 60 * 24);

  if (daysUntilEvent <= 1) return 0.5;
  if (daysUntilEvent <= 7) return 0.2;
  return 0;
}

export function demandRule(ctx: PricingContext): number {
  return ctx.recentBookings > 10 ? 0.15 : 0;
}
export function inventoryRule(ctx: PricingContext): number {
  if (ctx.totalTickets === 0) return 0;
  const remaining = ctx.totalTickets - ctx.bookedTickets;
  const pctRemaining = remaining / ctx.totalTickets;
  return pctRemaining < 0.2 ? 0.25 : 0;
}
export function calculatePrice(ctx: PricingContext): PriceBreakdown {
  const { basePrice, floorPrice, ceilingPrice, pricingRules } = ctx;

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
