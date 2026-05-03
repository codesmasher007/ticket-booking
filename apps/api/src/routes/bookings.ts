import { Router, Request, Response } from "express";
import { db, events, bookings } from "@repo/database";
import { eq, sql } from "drizzle-orm";
import { calculatePrice } from "../pricing/engine";

export const bookingsRouter = Router();

// ---------------------------------------------------------------------------
// GET /bookings?eventId=:id — list bookings for an event
// ---------------------------------------------------------------------------
bookingsRouter.get("/", async (req: Request, res: Response) => {
  const { eventId } = req.query as { eventId?: string };

  if (!eventId) {
    res.status(400).json({ error: "eventId query param is required" });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(bookings)
      .where(eq(bookings.eventId, eventId))
      .orderBy(bookings.createdAt);

    res.json({ data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch bookings" });
  }
});

// ---------------------------------------------------------------------------
// POST /bookings — create a booking with row-level locking (Phase 4)
// ---------------------------------------------------------------------------
bookingsRouter.post("/", async (req: Request, res: Response) => {
  const { eventId, userEmail, quantity } = req.body as {
    eventId: string;
    userEmail: string;
    quantity: number;
  };

  // Basic validation
  if (!eventId || !userEmail || !quantity || quantity < 1) {
    res.status(400).json({
      error: "eventId, userEmail, and quantity (≥1) are required",
    });
    return;
  }

  try {
    const result = await db.transaction(async (tx) => {
      // ----------------------------------------------------------------
      // 1. Lock the event row — prevents concurrent overbooking
      //    SELECT ... FOR UPDATE acquires an exclusive row-level lock.
      //    Any concurrent transaction hitting this same row will BLOCK
      //    here until we commit, then re-read the updated bookedTickets.
      // ----------------------------------------------------------------
      const lockedRows = await tx.execute(
        sql`SELECT * FROM events WHERE id = ${eventId} FOR UPDATE`
      );

      const event = (lockedRows as { rows: Array<Record<string, unknown>> }).rows[0] as {
        id: string;
        total_tickets: number;
        booked_tickets: number;
        base_price: string;
        floor_price: string;
        ceiling_price: string;
        pricing_rules: { timeWeight: number; demandWeight: number; inventoryWeight: number };
        date: string;
      } | undefined;

      if (!event) {
        throw Object.assign(new Error("Event not found"), { status: 404 });
      }

      // ----------------------------------------------------------------
      // 2. Check availability AFTER acquiring the lock
      // ----------------------------------------------------------------
      const available = event.total_tickets - event.booked_tickets;
      if (quantity > available) {
        throw Object.assign(
          new Error(
            `Only ${available} ticket(s) remaining — requested ${quantity}`
          ),
          { status: 409 }
        );
      }

      // ----------------------------------------------------------------
      // 3. Calculate current price
      // ----------------------------------------------------------------
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recentRows = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.eventId, eventId));
      const recentBookings = recentRows.filter(
        (b) => new Date(b.createdAt) >= oneHourAgo
      ).length;

      const { currentPrice } = calculatePrice({
        basePrice: parseFloat(event.base_price),
        floorPrice: parseFloat(event.floor_price),
        ceilingPrice: parseFloat(event.ceiling_price),
        eventDate: new Date(event.date),
        totalTickets: event.total_tickets,
        bookedTickets: event.booked_tickets,
        recentBookings,
        pricingRules: event.pricing_rules,
      });

      // ----------------------------------------------------------------
      // 4. Insert booking
      // ----------------------------------------------------------------
      const [booking] = await tx
        .insert(bookings)
        .values({
          eventId,
          userEmail,
          quantity,
          pricePaid: currentPrice.toFixed(2),
        })
        .returning();

      // ----------------------------------------------------------------
      // 5. Update event counters + current price
      // ----------------------------------------------------------------
      await tx
        .update(events)
        .set({
          bookedTickets: event.booked_tickets + quantity,
          currentPrice: currentPrice.toFixed(2),
        })
        .where(eq(events.id, eventId));

      return booking;
    });

    res.status(201).json({ data: result });
  } catch (err: unknown) {
    const e = err as Error & { status?: number };
    if (e.status === 404) {
      res.status(404).json({ error: e.message });
    } else if (e.status === 409) {
      res.status(409).json({ error: e.message });
    } else {
      console.error(err);
      res.status(500).json({ error: "Failed to create booking" });
    }
  }
});
