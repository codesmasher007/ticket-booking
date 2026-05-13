import { bookings, db, events } from "@repo/database";
import { eq } from "drizzle-orm";
import { Request, Response, Router } from "express";
import { calculatePrice } from "../pricing/engine";

export const bookingsRouter = Router();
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

bookingsRouter.post("/", async (req: Request, res: Response) => {
  const { eventId, userEmail, quantity } = req.body as {
    eventId: string;
    userEmail: string;
    quantity: number;
  };

  if (!eventId || !userEmail || !quantity || quantity < 1) {
    res.status(400).json({
      error: "eventId, userEmail, and quantity (≥1) are required",
    });
    return;
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, eventId))
        .for("update");

      if (!event) {
        throw Object.assign(new Error("Event not found"), { status: 404 });
      }

      const available = event.totalTickets - event.bookedTickets;
      if (quantity > available) {
        throw Object.assign(
          new Error(
            `Only ${available} ticket(s) remaining — requested ${quantity}`,
          ),
          { status: 409 },
        );
      }

      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recentRows = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.eventId, eventId));
      const recentBookings = recentRows.filter(
        (b) => new Date(b.createdAt) >= oneHourAgo,
      ).length;

      const { currentPrice } = calculatePrice({
        basePrice: parseFloat(event.basePrice),
        floorPrice: parseFloat(event.floorPrice),
        ceilingPrice: parseFloat(event.ceilingPrice),
        eventDate: new Date(event.date),
        totalTickets: event.totalTickets,
        bookedTickets: event.bookedTickets,
        recentBookings,
        pricingRules: event.pricingRules,
      });

      const [booking] = await tx
        .insert(bookings)
        .values({
          eventId,
          userEmail,
          quantity,
          pricePaid: currentPrice.toFixed(2),
        })
        .returning();

      await tx
        .update(events)
        .set({
          bookedTickets: event.bookedTickets + quantity,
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
