import { bookings, db, events } from "@repo/database";
import { Request, Response, Router } from "express";
import { requireApiKey } from "../middleware/auth";

export const seedRouter = Router();

seedRouter.post("/", requireApiKey, async (_req: Request, res: Response) => {
  try {
    function daysFromNow(days: number): Date {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return d;
    }

    await db.delete(bookings);
    await db.delete(events);

    const sampleEvents = [
      {
        name: "Neon Nights Music Festival",
        description:
          "An electrifying outdoor music festival featuring top electronic and indie artists across three stages.",
        venue: "Amphitheatre Grounds, Mumbai",
        date: daysFromNow(3),
        totalTickets: 500,
        bookedTickets: 420,
        basePrice: "1200.00",
        currentPrice: "1200.00",
        floorPrice: "800.00",
        ceilingPrice: "3000.00",
        pricingRules: {
          timeWeight: 1.0,
          demandWeight: 1.0,
          inventoryWeight: 1.0,
        },
      },
      {
        name: "TechConf 2026",
        description:
          "India's premier developer conference. Talks on distributed systems and frontend excellence.",
        venue: "HICC, Hyderabad",
        date: daysFromNow(12),
        totalTickets: 1000,
        bookedTickets: 310,
        basePrice: "2500.00",
        currentPrice: "2500.00",
        floorPrice: "2000.00",
        ceilingPrice: "5000.00",
        pricingRules: {
          timeWeight: 1.2,
          demandWeight: 0.8,
          inventoryWeight: 1.0,
        },
      },
      {
        name: "Stand-Up Spectacular",
        description:
          "A night of laughs with six of India's most celebrated stand-up comedians.",
        venue: "Canvas Laugh Club, Delhi",
        date: daysFromNow(1),
        totalTickets: 200,
        bookedTickets: 198,
        basePrice: "800.00",
        currentPrice: "800.00",
        floorPrice: "600.00",
        ceilingPrice: "2000.00",
        pricingRules: {
          timeWeight: 1.0,
          demandWeight: 1.5,
          inventoryWeight: 1.0,
        },
      },
      {
        name: "Classical Fusion Evening",
        description:
          "A serene evening blending Carnatic classical music with contemporary jazz.",
        venue: "Chowdiah Memorial Hall, Bangalore",
        date: daysFromNow(45),
        totalTickets: 300,
        bookedTickets: 40,
        basePrice: "600.00",
        currentPrice: "600.00",
        floorPrice: "400.00",
        ceilingPrice: "1200.00",
        pricingRules: {
          timeWeight: 1.0,
          demandWeight: 1.0,
          inventoryWeight: 0.8,
        },
      },
      {
        name: "Startup Summit 2026",
        description:
          "Connect with 200+ founders, investors, and mentors shaping India's startup ecosystem.",
        venue: "Bombay Exhibition Centre, Mumbai",
        date: daysFromNow(6),
        totalTickets: 800,
        bookedTickets: 560,
        basePrice: "1800.00",
        currentPrice: "1800.00",
        floorPrice: "1200.00",
        ceilingPrice: "4000.00",
        pricingRules: {
          timeWeight: 1.0,
          demandWeight: 1.0,
          inventoryWeight: 1.2,
        },
      },
    ];

    const inserted = await db.insert(events).values(sampleEvents).returning();

    res.json({
      message: "Database seeded successfully",
      eventsCreated: inserted.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to seed database" });
  }
});
