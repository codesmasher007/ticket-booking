import { Router, Request, Response } from "express";
import { db, events, bookings } from "@repo/database";
import { eq, sum, count, avg } from "drizzle-orm";

export const analyticsRouter = Router();

// ---------------------------------------------------------------------------
// GET /analytics/events/:id — per-event metrics
// ---------------------------------------------------------------------------
analyticsRouter.get("/events/:id", async (req: Request, res: Response) => {
  try {
    const [event] = await db
      .select()
      .from(events)
      .where(eq(events.id, req.params.id));

    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }

    const [metrics] = await db
      .select({
        totalBookings: count(bookings.id),
        totalTicketsSold: sum(bookings.quantity),
        totalRevenue: sum(bookings.pricePaid),
        averagePrice: avg(bookings.pricePaid),
      })
      .from(bookings)
      .where(eq(bookings.eventId, req.params.id));

    res.json({
      data: {
        eventId: event.id,
        eventName: event.name,
        totalTickets: event.totalTickets,
        bookedTickets: event.bookedTickets,
        remainingTickets: event.totalTickets - event.bookedTickets,
        soldPercentage: ((event.bookedTickets / event.totalTickets) * 100).toFixed(1),
        totalBookings: Number(metrics?.totalBookings ?? 0),
        totalTicketsSold: Number(metrics?.totalTicketsSold ?? 0),
        totalRevenue: parseFloat((metrics?.totalRevenue ?? "0").toString()).toFixed(2),
        averagePrice: parseFloat((metrics?.averagePrice ?? "0").toString()).toFixed(2),
        basePrice: parseFloat(event.basePrice),
        currentPrice: parseFloat(event.currentPrice),
        floorPrice: parseFloat(event.floorPrice),
        ceilingPrice: parseFloat(event.ceilingPrice),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch event analytics" });
  }
});

// ---------------------------------------------------------------------------
// GET /analytics/summary — system-wide metrics
// ---------------------------------------------------------------------------
analyticsRouter.get("/summary", async (_req: Request, res: Response) => {
  try {
    const allEvents = await db.select().from(events);

    const [bookingMetrics] = await db
      .select({
        totalBookings: count(bookings.id),
        totalTicketsSold: sum(bookings.quantity),
        totalRevenue: sum(bookings.pricePaid),
      })
      .from(bookings);

    const totalTickets = allEvents.reduce((s, e) => s + e.totalTickets, 0);
    const totalBooked = allEvents.reduce((s, e) => s + e.bookedTickets, 0);

    res.json({
      data: {
        totalEvents: allEvents.length,
        totalTickets,
        totalBooked,
        totalRemaining: totalTickets - totalBooked,
        occupancyRate: totalTickets > 0
          ? ((totalBooked / totalTickets) * 100).toFixed(1)
          : "0.0",
        totalBookings: Number(bookingMetrics?.totalBookings ?? 0),
        totalTicketsSold: Number(bookingMetrics?.totalTicketsSold ?? 0),
        totalRevenue: parseFloat(
          (bookingMetrics?.totalRevenue ?? "0").toString()
        ).toFixed(2),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch summary analytics" });
  }
});
