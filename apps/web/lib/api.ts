const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export interface Event {
  id: string;
  name: string;
  description: string | null;
  venue: string;
  date: string;
  totalTickets: number;
  bookedTickets: number;
  availableTickets: number;
  basePrice: number;
  currentPrice: number;
  floorPrice: number;
  ceilingPrice: number;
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

export interface EventDetail extends Event {
  pricingRules: { timeWeight: number; demandWeight: number; inventoryWeight: number };
  priceBreakdown: PriceBreakdown;
  createdAt: string;
}

export interface Booking {
  id: string;
  eventId: string;
  userEmail: string;
  quantity: number;
  pricePaid: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
export async function fetchEvents(): Promise<Event[]> {
  const res = await fetch(`${API_BASE}/events`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch events");
  const json = (await res.json()) as { data: Event[] };
  return json.data;
}

export async function fetchEvent(id: string): Promise<EventDetail> {
  const res = await fetch(`${API_BASE}/events/${id}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch event");
  const json = (await res.json()) as { data: EventDetail };
  return json.data;
}

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------
export async function fetchBookingsByEmail(email: string): Promise<Booking[]> {
  const res = await fetch(`${API_BASE}/bookings?userEmail=${encodeURIComponent(email)}`, {
    cache: "no-store",
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { data: Booking[] };
  return json.data;
}

export async function fetchBookingsByEvent(eventId: string): Promise<Booking[]> {
  const res = await fetch(`${API_BASE}/bookings?eventId=${encodeURIComponent(eventId)}`, {
    cache: "no-store",
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { data: Booking[] };
  return json.data;
}

export async function createBooking(data: {
  eventId: string;
  userEmail: string;
  quantity: number;
}): Promise<{ success: true; data: Booking } | { success: false; error: string }> {
  const res = await fetch(`${API_BASE}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = (await res.json()) as { data?: Booking; error?: string };
  if (!res.ok) return { success: false, error: json.error ?? "Booking failed" };
  return { success: true, data: json.data! };
}
