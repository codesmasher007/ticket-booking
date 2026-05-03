import "dotenv/config";
import { db, events, bookings } from "./index";

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------
function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

// ---------------------------------------------------------------------------
// Sample events
// ---------------------------------------------------------------------------
const sampleEvents = [
  {
    name: "Neon Nights Music Festival",
    description:
      "An electrifying outdoor music festival featuring top electronic and indie artists across three stages.",
    venue: "Amphitheatre Grounds, Mumbai",
    date: daysFromNow(3), // very soon → high time multiplier
    totalTickets: 500,
    bookedTickets: 420, // 84% sold → high inventory multiplier
    basePrice: "1200.00",
    currentPrice: "1200.00",
    floorPrice: "800.00",
    ceilingPrice: "3000.00",
    pricingRules: { timeWeight: 1.0, demandWeight: 1.0, inventoryWeight: 1.0 },
  },
  {
    name: "TechConf 2026",
    description:
      "India's premier developer conference. Talks on AI, distributed systems, and frontend excellence.",
    venue: "HICC, Hyderabad",
    date: daysFromNow(12), // within 2 weeks → moderate time bump
    totalTickets: 1000,
    bookedTickets: 310, // 31% sold → no inventory bump yet
    basePrice: "2500.00",
    currentPrice: "2500.00",
    floorPrice: "2000.00",
    ceilingPrice: "5000.00",
    pricingRules: { timeWeight: 1.2, demandWeight: 0.8, inventoryWeight: 1.0 },
  },
  {
    name: "Stand-Up Spectacular",
    description:
      "A night of laughs with six of India's most celebrated stand-up comedians.",
    venue: "Canvas Laugh Club, Delhi",
    date: daysFromNow(1), // tomorrow → maximum time multiplier
    totalTickets: 200,
    bookedTickets: 198, // 99% sold → maximum pressure
    basePrice: "800.00",
    currentPrice: "800.00",
    floorPrice: "600.00",
    ceilingPrice: "2000.00",
    pricingRules: { timeWeight: 1.0, demandWeight: 1.5, inventoryWeight: 1.0 },
  },
  {
    name: "Classical Fusion Evening",
    description:
      "A serene evening blending Carnatic classical music with contemporary jazz.",
    venue: "Chowdiah Memorial Hall, Bangalore",
    date: daysFromNow(45), // far out → base price
    totalTickets: 300,
    bookedTickets: 40,
    basePrice: "600.00",
    currentPrice: "600.00",
    floorPrice: "400.00",
    ceilingPrice: "1200.00",
    pricingRules: { timeWeight: 1.0, demandWeight: 1.0, inventoryWeight: 0.8 },
  },
  {
    name: "Startup Summit 2026",
    description:
      "Connect with 200+ founders, investors, and mentors shaping India's startup ecosystem.",
    venue: "Bombay Exhibition Centre, Mumbai",
    date: daysFromNow(6), // within 7 days → +20% time rule
    totalTickets: 800,
    bookedTickets: 560, // 70% sold → approaching inventory threshold
    basePrice: "1800.00",
    currentPrice: "1800.00",
    floorPrice: "1200.00",
    ceilingPrice: "4000.00",
    pricingRules: { timeWeight: 1.0, demandWeight: 1.0, inventoryWeight: 1.2 },
  },
];

// ---------------------------------------------------------------------------
// Seed function
// ---------------------------------------------------------------------------
export async function seed() {
  console.log("🌱 Seeding database...");

  // Clear existing data (bookings first due to FK)
  await db.delete(bookings);
  await db.delete(events);
  console.log("  ✓ Cleared existing data");

  // Insert events
  const insertedEvents = await db.insert(events).values(sampleEvents).returning();
  console.log(`  ✓ Inserted ${insertedEvents.length} events`);

  // Insert sample bookings spread across events
  const sampleBookings = [];

  for (const event of insertedEvents) {
    const bookingCount = Math.min(
      event.bookedTickets,
      Math.floor(Math.random() * 8) + 3
    );
    let remaining = event.bookedTickets;

    for (let i = 0; i < bookingCount && remaining > 0; i++) {
      const qty = i === bookingCount - 1 ? remaining : Math.floor(Math.random() * 3) + 1;
      remaining -= qty;
      if (qty <= 0) break;

      const emails = [
        "alice@example.com",
        "bob@example.com",
        "carol@example.com",
        "dave@example.com",
        "eve@example.com",
        "frank@example.com",
        "grace@example.com",
        "henry@example.com",
      ];

      sampleBookings.push({
        eventId: event.id,
        userEmail: emails[Math.floor(Math.random() * emails.length)]!,
        quantity: qty,
        pricePaid: event.basePrice,
      });
    }
  }

  await db.insert(bookings).values(sampleBookings);
  console.log(`  ✓ Inserted ${sampleBookings.length} bookings`);

  console.log("✅ Seeding complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
