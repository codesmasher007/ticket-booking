import { bookings, db, events } from "@repo/database";
import { desc, eq } from "drizzle-orm";
import { Request, Response, Router } from "express";
import { requireApiKey } from "../middleware/auth";
import { calculatePrice } from "../pricing/engine";

export const eventsRouter = Router();
async function getRecentBookingCount(eventId: string): Promise<number> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const rows = await db
    .select()
    .from(bookings)
    .where(eq(bookings.eventId, eventId));
  return rows.filter((b) => new Date(b.createdAt) >= oneHourAgo).length;
}

function buildPricingCtx(
  event: typeof events.$inferSelect,
  recentBookings: number,
) {
  return {
    basePrice: parseFloat(event.basePrice),
    floorPrice: parseFloat(event.floorPrice),
    ceilingPrice: parseFloat(event.ceilingPrice),
    eventDate: new Date(event.date),
    totalTickets: event.totalTickets,
    bookedTickets: event.bookedTickets,
    recentBookings,
    pricingRules: event.pricingRules,
  };
}

eventsRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const allEvents = await db.select().from(events).orderBy(desc(events.date));

    const result = await Promise.all(
      allEvents.map(async (event) => {
        const recentCount = await getRecentBookingCount(event.id);
        const { currentPrice } = calculatePrice(
          buildPricingCtx(event, recentCount),
        );
        return {
          id: event.id,
          name: event.name,
          description: event.description,
          venue: event.venue,
          date: event.date,
          totalTickets: event.totalTickets,
          bookedTickets: event.bookedTickets,
          availableTickets: event.totalTickets - event.bookedTickets,
          basePrice: parseFloat(event.basePrice),
          currentPrice,
          floorPrice: parseFloat(event.floorPrice),
          ceilingPrice: parseFloat(event.ceilingPrice),
        };
      }),
    );

    res.json({ data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch events" });
  }
});

eventsRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const [event] = await db
      .select()
      .from(events)
      .where(eq(events.id, req.params.id));

    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }

    const recentCount = await getRecentBookingCount(event.id);
    const breakdown = calculatePrice(buildPricingCtx(event, recentCount));

    res.json({
      data: {
        id: event.id,
        name: event.name,
        description: event.description,
        venue: event.venue,
        date: event.date,
        totalTickets: event.totalTickets,
        bookedTickets: event.bookedTickets,
        availableTickets: event.totalTickets - event.bookedTickets,
        pricingRules: event.pricingRules,
        priceBreakdown: breakdown,
        createdAt: event.createdAt,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch event" });
  }
});

eventsRouter.post("/", requireApiKey, async (req: Request, res: Response) => {
  try {
    const {
      name,
      description,
      venue,
      date,
      totalTickets,
      basePrice,
      floorPrice,
      ceilingPrice,
      pricingRules,
    } = req.body as {
      name: string;
      description?: string;
      venue: string;
      date: string;
      totalTickets: number;
      basePrice: number;
      floorPrice: number;
      ceilingPrice: number;
      pricingRules?: {
        timeWeight: number;
        demandWeight: number;
        inventoryWeight: number;
      };
    };

    if (
      !name ||
      !venue ||
      !date ||
      !totalTickets ||
      !basePrice ||
      !floorPrice ||
      !ceilingPrice
    ) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const [created] = await db
      .insert(events)
      .values({
        name,
        description,
        venue,
        date: new Date(date),
        totalTickets,
        bookedTickets: 0,
        basePrice: basePrice.toFixed(2),
        currentPrice: basePrice.toFixed(2),
        floorPrice: floorPrice.toFixed(2),
        ceilingPrice: ceilingPrice.toFixed(2),
        pricingRules: pricingRules ?? {
          timeWeight: 1.0,
          demandWeight: 1.0,
          inventoryWeight: 1.0,
        },
      })
      .returning();

    res.status(201).json({ data: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create event" });
  }
});
